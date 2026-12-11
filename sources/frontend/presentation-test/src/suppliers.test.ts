/*
 * Suppliers (batch C): server list (search and page from the concept, in the address), record with
 * contacts and orders, and the purchase order (items through the product picker, draft, sending, receiving).
 */
import { ProductPickerScope } from 'petshop-frontend-presentation/components';
import { SupplierDetailScope, SupplierListScope, SupplierOrderScope } from 'petshop-frontend-presentation/suppliers';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mockProducts, mockSuppliers, queried } from './catalog.fixture';
import { screenOf, sessionOf, startPetshop } from './harness';

afterEach(() => vi.restoreAllMocks());

/** Text with the currency's (Intl) fixed space as a regular space. */
const plain = (text: string) => text.replace(/\u00a0/g, ' ');

const start = (location: string) => startPetshop(location, { session: sessionOf('manager') });

describe('supplier list', () => {
  it('cold start with search and page; the page beyond the last goes back to the last', async () => {
    const api = mockSuppliers();
    const h = await start('/store/suppliers/list?foa=casa&fob=9');
    const list = screenOf(h) as SupplierListScope;
    expect(list).toBeInstanceOf(SupplierListScope);
    expect(api.list).toHaveBeenCalledWith(queried({ q: 'casa', page: 8, size: 25 }));
    expect(h.history.token).toBe('/store/suppliers/list?foa=casa&fob=4');
    expect(list.query.pageIndex).toBe(3);
    expect(list.rows[0]!.cnpj).toBe('11.222.333/0001-81');
    await list.onQuery({ ...list.query, pageIndex: 0 });
    list.onSyncSearch('ipê');
    await list.onSearch();
    await h.settle();
    expect(h.history.token).toBe('/store/suppliers/list?foa=ip%C3%AA');
    h.release();
  });

  it('opens the record and goes back to the same page', async () => {
    mockSuppliers();
    const h = await start('/store/suppliers/list?fob=2');
    await (screenOf(h) as SupplierListScope).onOpen(30);
    await h.settle();
    expect(h.history.token).toBe('/store/suppliers/detail?fob=2&ffa=30');
    const detail = screenOf(h) as SupplierDetailScope;
    expect(detail.title).toBe('Fornecedor 30');
    expect(detail.summary).toBe('3 produtos · 1 pedido em aberto');
    await detail.onBack();
    await h.settle();
    expect(h.history.token).toBe('/store/suppliers/list?fob=2');
    h.release();
  });
});

describe('supplier record', () => {
  it('edits contacts and registration; an invalid CNPJ holds the save', async () => {
    const api = mockSuppliers();
    const h = await start('/store/suppliers/detail?ffa=7');
    const detail = screenOf(h) as SupplierDetailScope;
    await detail.onAddContact();
    await detail.onSave();
    expect(api.update).not.toHaveBeenCalled();
    expect(detail.contactsError).toBe('Todo contato precisa de nome.');
    const added = detail.contacts[1]!;
    await detail.onEditContact(added.key, 'name', 'Beto');
    await detail.onEditContact(added.key, 'phone', '(11) 3333-4444');
    detail.onSyncCnpj('11.222.333/0001-82');
    expect(detail.cnpjError).toBe('CNPJ inválido.');
    detail.onSyncCnpj('11.222.333/0001-81');
    await detail.onSave();
    await h.settle();
    expect(api.update).toHaveBeenCalledWith(
      expect.objectContaining({
        pathParams: { id: 7 },
        body: expect.objectContaining({ cnpj: '11222333000181', contacts: [expect.anything(), { name: 'Beto', phone: '1133334444', email: '' }] }),
      }),
    );
    expect(detail.dirty).toBe(false);
    h.release();
  });

  it('creation: saving puts the id in the address', async () => {
    mockSuppliers();
    const h = await start('/store/suppliers/detail');
    const detail = screenOf(h) as SupplierDetailScope;
    expect(detail.heading).toBe('Novo fornecedor');
    detail.onSyncName('Pet Distribuidora');
    detail.onSyncCnpj('11222333000181');
    detail.onSyncLead('5');
    await detail.onSave();
    await h.settle();
    expect(h.history.token).toBe('/store/suppliers/detail?ffa=81');
    h.release();
  });
});

describe('purchase order', () => {
  it('new order: the supplier\'s products through the picker, saves, sends and notifies the record', async () => {
    const api = mockSuppliers();
    const products = mockProducts();
    const h = await start('/store/suppliers/detail/order?ffa=7');
    const order = h.scope.dialog as SupplierOrderScope;
    expect(order).toBeInstanceOf(SupplierOrderScope);
    expect(order.isNew).toBe(true);
    const picker = order.picker as ProductPickerScope;
    await picker.onSearch('');
    expect(products.list).toHaveBeenLastCalledWith(queried({ supplier: 7 }));
    await picker.onPick(2);
    order.onSyncQuantity('3');
    await order.onAddItem();
    await picker.onPick(2);
    order.onSyncQuantity('2');
    await order.onAddItem();
    expect(order.items).toEqual([{ productId: 2, sku: 'PC-00002', productName: 'Produto 2', quantity: 5, cost: 1200 }]);
    expect(plain(order.totalLabel)).toBe('5 unidades · R$ 60,00');
    const ordersBefore = api.orders.mock.calls.length;
    await order.onSend();
    await h.settle();
    expect(api.createOrder).toHaveBeenCalledWith(
      expect.objectContaining({ pathParams: { id: 7 }, body: { unitId: 1, items: [{ productId: 2, quantity: 5, cost: 1200 }] } }),
    );
    expect(api.updateOrder).toHaveBeenCalledWith(expect.objectContaining({ pathParams: { id: 7, orderId: 9 }, body: { status: 'sent' } }));
    expect(h.history.token).toBe('/store/suppliers/detail/order?ffa=7&fpa=9');
    expect(order.status).toBe('sent');
    expect(order.editable).toBe(false);
    expect(api.orders.mock.calls.length).toBeGreaterThan(ordersBefore);
    h.release();
  });

  it('pasted link to a draft order: items from the server; changing the quantity marks it for saving', async () => {
    const api = mockSuppliers();
    mockProducts();
    const h = await start('/store/suppliers/detail/order?ffa=7&fpa=5');
    const order = h.scope.dialog as SupplierOrderScope;
    expect(order.number).toBe('PC-00005');
    expect(order.items).toHaveLength(1);
    await order.onSetQuantity(1, 10);
    expect(order.dirty).toBe(true);
    await order.onSave();
    await h.settle();
    expect(api.updateOrder).toHaveBeenCalledWith(
      expect.objectContaining({ pathParams: { id: 7, orderId: 5 }, body: { items: [{ productId: 1, quantity: 10, cost: 600 }] } }),
    );
    await order.onClose();
    await h.settle();
    expect(h.history.token).toBe('/store/suppliers/detail?ffa=7');
    h.release();
  });

  it('an order without a supplier in the address goes to the list', async () => {
    mockSuppliers();
    const h = await start('/store/suppliers/detail/order?fpa=5');
    expect(h.history.token.startsWith('/store/suppliers/list')).toBe(true);
    h.release();
  });
});
