/*
 * POS: the "sell" flow with an F5 in the middle.
 */
import { ApiError } from 'petshop-frontend-presentation/domain';
import { PosPaymentScope, PosReceiptScope, PosScope } from 'petshop-frontend-presentation/pos';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { screenOf } from './harness';
import { draft, DOG_FOOD, lastServer, fakeServer, start } from './pos.fixture';

afterEach(() => vi.restoreAllMocks());
describe('POS: selling', () => {
  it('cart → payment (Pix) → authorization → receipt → new sale', async () => {
    const server = fakeServer(draft(15, [DOG_FOOD]));
    const { pay, task: wait } = server;
    server.receipt.mockResolvedValue('<html><body>Recibo nº 15</body></html>');
    const h = await start('/store/pos?pva=15');
    const pos = screenOf(h) as PosScope;

    await pos.onCheckout();
    await h.settle();
    expect(h.history.token).toBe('/store/pos/payment?pva=15');
    const payment = h.scope.dialog as PosPaymentScope;
    expect(payment).toBeInstanceOf(PosPaymentScope);
    expect(payment.total).toBe(25980);
    expect(payment.canConfirm).toBe(false); // no method
    expect(screenOf(h)).toBe(pos);

    await payment.onSelectMethod(1); // Pix
    await h.settle();
    expect(h.history.token).toBe('/store/pos/payment?pva=15&pga=pix');
    expect(payment.canConfirm).toBe(true);

    await payment.onConfirm();
    await h.settle();
    expect(pay).toHaveBeenCalledWith(15, [{ method: 'pix', amount: 25980, installments: 1 }]);
    expect(wait).toHaveBeenCalledWith(7);
    expect(h.history.token).toBe('/store/pos/receipt?pza=15');
    const receipt = h.scope.dialog as PosReceiptScope;
    expect(receipt).toBeInstanceOf(PosReceiptScope);
    expect(receipt.html).toContain('Recibo nº 15');
    expect(pos.sale).toBeUndefined();
    expect(pos.lines).toEqual([]);

    await receipt.onClose();
    await h.settle();
    expect(h.history.token).toBe('/store/pos');
    expect(h.scope.dialog).toBeUndefined();
    // the cart was not fetched again when opening and closing the dialogs (rule 17)
    expect(server.get).toHaveBeenCalledTimes(2); // the POS and the payment, once each
    h.release();
  });

  it('F5 in the middle of the authorization: the already paid sale leads to the receipt', async () => {
    fakeServer(draft(15, [DOG_FOOD], 'paid'));
    lastServer.receipt.mockResolvedValue('<p>Recibo</p>');
    const h = await start('/store/pos/payment?pva=15&pga=credit');
    expect(h.history.token).toBe('/store/pos/receipt?pza=15');
    expect(h.scope.dialog).toBeInstanceOf(PosReceiptScope);
    // the POS behind the receipt: empty cart, without the "sale already paid" notice about the sale that just left
    const pos = screenOf(h) as PosScope;
    expect(pos.sale).toBeUndefined();
    expect(pos.notice).toBe('');
    h.release();
  });

  it('card declined: the notice stays in the dialog, and the cart remains', async () => {
    fakeServer(draft(15, [{ ...DOG_FOOD, quantity: 1, price: 10013, subtotal: 10013 }]));
    lastServer.pay.mockResolvedValue({ taskId: 8 });
    lastServer.task.mockResolvedValue({ id: 8, kind: 'payment', progress: 1, done: true, error: 'Cartão recusado pela operadora.' });
    const h = await start('/store/pos/payment?pva=15&pga=credit');
    const payment = h.scope.dialog as PosPaymentScope;
    expect(payment.installmentOptions[0]).toBe('À vista · R$ 100,13');
    await payment.onSelectInstallments(2);
    await payment.onConfirm();
    await h.settle();
    expect(lastServer.pay).toHaveBeenCalledWith(15, [{ method: 'credit', amount: 10013, installments: 3 }]);
    expect(payment.error).toBe('Cartão recusado pela operadora.');
    expect(payment.authorizing).toBe(false);
    expect(h.history.token).toBe('/store/pos/payment?pva=15&pga=credit');
    expect((screenOf(h) as PosScope).lines).toHaveLength(1);
    h.release();
  });

  it('cash: change calculated; with no open register, the server refuses and the notice shows', async () => {
    fakeServer(draft(15, [DOG_FOOD]));
    lastServer.pay.mockRejectedValue(new ApiError(409, { code: 'conflict', message: 'Não há caixa aberto hoje nesta unidade.' }));
    const h = await start('/store/pos/payment?pva=15&pga=cash');
    const payment = h.scope.dialog as PosPaymentScope;
    payment.onSyncReceived('200.00');
    expect(payment.blocker).toBe('O valor recebido é menor que o total.');
    payment.onSyncReceived('300.00');
    expect(payment.changeLabel).toBe('Troco: R$ 40,20');
    await payment.onConfirm();
    await h.settle();
    expect(payment.error).toBe('Não há caixa aberto hoje nesta unidade.');
    expect(h.history.token).toBe('/store/pos/payment?pva=15&pga=cash');
    h.release();
  });

  it('payment with no sale in the address warns; closing goes back to the POS', async () => {
    fakeServer();
    const h = await start('/store/pos/payment');
    const payment = h.scope.dialog as PosPaymentScope;
    expect(payment.error).toContain('Não há venda em aberto');
    await payment.onClose();
    await h.settle();
    expect(h.history.token).toBe('/store/pos');
    h.release();
  });
});
