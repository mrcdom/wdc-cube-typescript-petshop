/*
 * The router on Node (POS), with native Request/Response and the in-memory journal.
 */
import { type Page } from 'petshop-shared-api';
import { describe, expect, it } from 'vitest';
import { newStore, signedIn, testApi } from '../support/helpers';

describe('POS', () => {
  it('draft, items, payment with a slow task, stock and receipt', async () => {
    let clock = 0;
    const client = await signedIn(testApi(newStore(), { clock: () => clock }));
    const sale = await client.json<{ id: number; status: string }>('POST', '/sales', { unitId: 1, customerId: 1 }, 201);
    const product = (await client.json<Page<{ id: number; price: number; stock: number }>>('GET', '/products?unit=1&stock=ok&active=1&size=25')).items[0]!;
    const cart = await client.json<{ total: number; items: unknown[] }>('PATCH', `/sales/${sale.id}`, {
      items: [
        { kind: 'product', refId: product.id, quantity: 2 },
        { kind: 'service', refId: 1, quantity: 1, size: 'L' },
      ],
    });
    expect(cart.items).toHaveLength(2);
    const total = cart.total;
    expect((await client.call('POST', `/sales/${sale.id}/payments`, { payments: [{ method: 'pix', amount: total - 1 }] })).status).toBe(422);
    const { taskId } = await client.json<{ taskId: number }>(
      'POST',
      `/sales/${sale.id}/payments`,
      { payments: [{ method: total % 100 === 13 ? 'pix' : 'debit', amount: total }] },
      202,
    );
    const pending = await client.json<{ done: boolean; progress: number }>('GET', `/tasks/${taskId}`);
    expect(pending.done).toBe(false);
    clock = 10_000;
    const done = await client.json<{ done: boolean; result: { status: string } }>('GET', `/tasks/${taskId}`);
    expect(done).toMatchObject({ done: true, result: { status: 'paid' } });
    expect((await client.json<{ status: string }>('GET', `/sales/${sale.id}`)).status).toBe('paid');
    const after = await client.json<{ levels: { unitId: number; quantity: number }[] }>('GET', `/products/${product.id}`);
    expect(after.levels.find((l) => l.unitId === 1)!.quantity).toBe(product.stock - 2);
    const receipt = await client.call('GET', `/sales/${sale.id}/receipt`);
    expect(receipt.headers.get('Content-Type')).toContain('text/html');
    expect(await receipt.text()).toContain(`Recibo nº ${sale.id}`);
  });
});
