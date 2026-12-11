/*
 * Vendas na API: exportação (todas as linhas da consulta) e o preço dos serviços mantido quando o
 * PDV reenvia a lista de itens sem o porte.
 */
import type { Page } from 'petshop-shared-api';
import { describe, expect, it } from 'vitest';
import { signedIn } from '../support/helpers';

type Row = { id: number; at: string; total: number };

describe('vendas: exportação', () => {
  it('devolve todas as linhas da consulta, na ordem pedida, com a soma', async () => {
    const client = await signedIn();
    const page = await client.json<Page<Row> & { sum: number }>('GET', '/vendas?unidade=1&periodo=30d&size=25');
    const all = await client.json<{ items: Row[]; total: number; sum: number }>('GET', '/vendas/exportacao?unidade=1&periodo=30d&sort=total:desc');
    expect(all.total).toBe(page.total);
    expect(all.items).toHaveLength(page.total);
    expect(all.sum).toBe(page.sum);
    for (let i = 1; i < all.items.length; i++) expect(all.items[i - 1]!.total).toBeGreaterThanOrEqual(all.items[i]!.total);
    expect((await client.call('GET', '/vendas/exportacao?sort=senha:asc')).status).toBe(400);
  });
});

describe('vendas: carrinho', () => {
  it('o serviço reenviado sem porte mantém o preço do porte escolhido', async () => {
    const client = await signedIn(undefined, 'ana');
    const services = await client.json<{ id: number; prices: Record<string, number> }[]>('GET', '/servicos');
    const service = services.find((s) => s.prices['L']! !== s.prices['M'])!;
    const sale = await client.json<{ id: number }>('POST', '/vendas', { unitId: 1 }, 201);
    const first = await client.json<{ items: { price: number }[] }>('PATCH', `/vendas/${sale.id}`, {
      items: [{ kind: 'service', refId: service.id, quantity: 1, size: 'L' }],
    });
    expect(first.items[0]!.price).toBe(service.prices['L']);
    const again = await client.json<{ items: { price: number; quantity: number }[] }>('PATCH', `/vendas/${sale.id}`, {
      items: [{ kind: 'service', refId: service.id, quantity: 2 }],
    });
    expect(again.items[0]).toMatchObject({ price: service.prices['L'], quantity: 2 });
    // um serviço novo, sem porte, vale o M
    const added = await client.json<{ items: { price: number }[] }>('PATCH', `/vendas/${sale.id}`, {
      items: [
        { kind: 'service', refId: service.id, quantity: 2 },
        { kind: 'service', refId: service.id, quantity: 1 },
      ],
    });
    expect(added.items.map((i) => i.price)).toEqual([service.prices['L'], service.prices['M']]);
  });

  it('o recibo mostra a forma de pagamento por extenso', async () => {
    const client = await signedIn();
    const services = await client.json<{ id: number; category: string }[]>('GET', '/servicos');
    const sale = await client.json<{ id: number }>('POST', '/vendas', { unitId: 1 }, 201);
    const cart = await client.json<{ total: number }>('PATCH', `/vendas/${sale.id}`, { items: [{ kind: 'service', refId: services[0]!.id, quantity: 1 }] });
    await client.json('POST', `/vendas/${sale.id}/pagamentos`, { payments: [{ method: 'pix', amount: cart.total }] }, 202);
    const html = await (await client.call('GET', `/vendas/${sale.id}/recibo`)).text();
    expect(html).toContain('Pix:');
  });
});
