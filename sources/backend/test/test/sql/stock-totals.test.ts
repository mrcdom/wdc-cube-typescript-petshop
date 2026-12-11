/*
 * The products' stored stock totals (`products.stock_total`, `minimum_total`): after each kind of write of the stock
 * levels (the seed's load, a movement, a stock count, a level's edit, a sale paid and cancelled, a purchase order
 * received, a product created, imported and deleted), they equal the sums over the levels; the list reads the same
 * stock, minimum and status as the levels' aggregation; keeping them is not journaled as a change of the product.
 */
import type { Page } from 'petshop-shared-api';
import type { PersistenceBackend } from 'petshop-backend-persistence';
import { describe, expect, it } from 'vitest';
import { backendOn, newStore } from '../support/backends';
import { signedIn, testApi } from '../support/helpers';

type Row = { id: number; sku: string; stock: number; minimum: number };

/** The levels' sums per product (every unit, or one), as the list computed them before the stored totals. */
const SUMS = (unit: string) => `SELECT p.id, coalesce(sum(l.quantity), 0)::int AS stock, coalesce(sum(l.minimum), 0)::int AS minimum
  FROM products p LEFT JOIN stock_levels l ON l.product_id = p.id ${unit} GROUP BY p.id`;
const STATUS = `CASE WHEN s.stock <= 0 THEN 'out_of_stock' WHEN s.stock < s.minimum THEN 'low' ELSE 'ok' END`;

async function open() {
  const store = newStore();
  const backend = backendOn(store) as PersistenceBackend;
  await backend.ready();
  const query = async (text: string, params: unknown[] = []) => (await backend.connections.query(text, params)).rows as Record<string, unknown>[];
  const client = await signedIn(testApi(store), 'ana');

  /** The products whose stored totals differ from the levels' sums: none. */
  const expectConsistent = async (what: string) => {
    const wrong = await query(`SELECT p.id, p.stock_total, p.minimum_total, s.stock, s.minimum FROM products p JOIN (${SUMS('')}) s ON s.id = p.id
      WHERE p.stock_total <> s.stock OR p.minimum_total <> s.minimum`);
    expect(wrong, what).toEqual([]);
  };

  /** The product as the list reads it (every unit and the unit), against the levels' sums. */
  const expectListed = async (productId: number, unitId = 1) => {
    for (const [path, unit] of [
      [`/products?size=100&sort=stock:desc&q=`, ''],
      [`/products?size=100&sort=stock:desc&unit=${unitId}&q=`, `AND l.unit_id = ${unitId}`],
    ] as const) {
      const [sku] = await query(`SELECT sku FROM products WHERE id = $1`, [productId]);
      const page = await client.json<Page<Row>>('GET', `${path}${encodeURIComponent(String(sku!['sku']))}`);
      const [sums] = await query(`SELECT stock, minimum FROM (${SUMS(unit)}) s WHERE id = $1`, [productId]);
      expect(
        page.items.find((r) => r.id === productId),
        `${path} ${productId}`,
      ).toMatchObject({ stock: sums!['stock'], minimum: sums!['minimum'] });
    }
  };

  /** The stock filters count what the levels' sums count. */
  const expectFilters = async () => {
    for (const [params, unit] of [
      ['', ''],
      ['&unit=1', 'AND l.unit_id = 1'],
    ] as const) {
      for (const status of ['ok', 'low', 'out_of_stock'] as const) {
        const page = await client.json<Page<Row>>('GET', `/products?stock=${status}${params}`);
        const [count] = await query(`SELECT count(*)::int AS n FROM (${SUMS(unit)}) s WHERE ${STATUS} = $1`, [status]);
        expect(page.total, `${status}${params}`).toBe(count!['n']);
      }
      const alert = await client.json<Page<Row>>('GET', `/products?stock=alert&sort=stock:desc&size=100${params}`);
      const expected = await query(`SELECT id, stock FROM (${SUMS(unit)}) s WHERE ${STATUS} <> 'ok' ORDER BY stock DESC, id LIMIT 100`);
      expect(
        alert.items.map((r) => [r.id, r.stock]),
        `alert${params}`,
      ).toEqual(expected.map((r) => [Number(r['id']), r['stock']]));
    }
  };

  return { query, client, expectConsistent, expectListed, expectFilters };
}

describe('stock totals', () => {
  it('kept by every write of the levels; the list reads what the levels sum', async () => {
    const { query, client, expectConsistent, expectListed, expectFilters } = await open();
    await expectConsistent('seed');
    await expectFilters();

    // a movement: the product's totals, and no change of the product in the demo journal
    const [moved] = await query(`SELECT product_id FROM stock_levels WHERE unit_id = 1 AND quantity > 3 ORDER BY product_id LIMIT 1`);
    const movedId = Number(moved!['product_id']);
    await client.json('POST', '/stock/movements', { unitId: 1, productId: movedId, kind: 'out', quantity: 3 }, 201);
    await expectConsistent('movement');
    await expectListed(movedId);
    expect(await query(`SELECT key FROM demo_change WHERE collection = 'products'`)).toEqual([]);

    // a stock count and a level's edit (the minimum)
    await client.json('POST', '/stock/counts', { unitId: 2, counts: [{ productId: movedId, quantity: 0 }] });
    await expectConsistent('stock count');
    await expectListed(movedId, 2);
    await client.json('PUT', `/stock/${movedId}/1`, { minimum: 999 });
    await expectConsistent('level edit');
    await expectListed(movedId);

    // a sale paid, then cancelled (the stock goes out and comes back)
    const product = (await client.json<Page<Row>>('GET', '/products?unit=1&stock=ok&active=1&size=25')).items[0]!;
    const sale = await client.json<{ id: number }>('POST', '/sales', { unitId: 1 }, 201);
    const cart = await client.json<{ total: number }>('PATCH', `/sales/${sale.id}`, { items: [{ kind: 'product', refId: product.id, quantity: 2 }] });
    await client.json('POST', `/sales/${sale.id}/payments`, { payments: [{ method: 'pix', amount: cart.total }] }, 202);
    await expectConsistent('sale paid');
    await expectListed(product.id);
    await client.json('PATCH', `/sales/${sale.id}`, { status: 'cancelled' });
    await expectConsistent('sale cancelled');
    await expectListed(product.id);

    // a purchase order received
    const suppliers = await client.json<Page<{ id: number; productCount: number }>>('GET', '/suppliers?size=100');
    const supplier = suppliers.items.find((s) => s.productCount > 0)!;
    const bought = (await client.json<Page<Row>>('GET', `/products?supplier=${supplier.id}&unit=1&size=25`)).items[0]!;
    const order = await client.json<{ id: number }>(
      'POST',
      `/suppliers/${supplier.id}/purchase-orders`,
      { unitId: 1, items: [{ productId: bought.id, quantity: 4, cost: 100 }] },
      201,
    );
    await client.json('PUT', `/suppliers/${supplier.id}/purchase-orders/${order.id}`, { status: 'sent' });
    await client.json('PUT', `/suppliers/${supplier.id}/purchase-orders/${order.id}`, { status: 'received' });
    await expectConsistent('purchase received');
    await expectListed(bought.id);

    // a product created (a level of minimum 2 in every unit) and imported
    const created = await client.json<{ id: number }>(
      'POST',
      '/products',
      { sku: 'ZZ-1', ean: '7891234567895', name: 'Ração Ágil 2kg', categoryId: 3, tags: [], price: 1999, cost: 999, supplierId: 1, active: true },
      201,
    );
    await expectConsistent('product created');
    await expectListed(created.id);
    const [{ units }] = (await query(`SELECT count(*)::int AS units FROM units`)) as [{ units: number }];
    expect(await query(`SELECT stock_total, minimum_total FROM products WHERE id = $1`, [created.id])).toEqual([{ stock_total: 0, minimum_total: 2 * units }]);
    await client.json('POST', '/products/import', 'name;category;price;cost;supplier\nPetisco importado;3;10,00;5,00;1\n', 202);
    const [imported] = await query(`SELECT id FROM products ORDER BY id DESC LIMIT 1`);
    expect(Number(imported!['id'])).toBeGreaterThan(created.id);
    await expectConsistent('product imported');
    await expectListed(Number(imported!['id']));

    // a product deleted (its levels first)
    expect((await client.call('DELETE', `/products/${created.id}`)).status).toBe(204);
    await expectConsistent('product deleted');
    await expectFilters();
    // a product's own change is journaled
    expect(await query(`SELECT key FROM demo_change WHERE collection = 'products' ORDER BY key`)).not.toEqual([]);
  });
});
