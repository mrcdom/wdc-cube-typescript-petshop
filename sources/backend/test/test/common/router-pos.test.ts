/*
 * O roteador no Node (PDV), com Request/Response nativos e o diário em memória.
 */
import { type Page } from 'petshop-shared-api';
import { describe, expect, it } from 'vitest';
import { newStore, signedIn, testApi } from '../support/helpers';

describe('PDV', () => {
  it('rascunho, itens, pagamento com tarefa lenta, estoque e recibo', async () => {
    let clock = 0;
    const client = await signedIn(testApi(newStore(), { clock: () => clock }));
    const sale = await client.json<{ id: number; status: string }>('POST', '/vendas', { unitId: 1, customerId: 1 }, 201);
    const product = (await client.json<Page<{ id: number; price: number; stock: number }>>('GET', '/produtos?unidade=1&estoque=ok&ativo=1&size=25')).items[0]!;
    const cart = await client.json<{ total: number; items: unknown[] }>('PATCH', `/vendas/${sale.id}`, {
      items: [
        { kind: 'produto', refId: product.id, quantity: 2 },
        { kind: 'servico', refId: 1, quantity: 1, size: 'G' },
      ],
    });
    expect(cart.items).toHaveLength(2);
    const total = cart.total;
    expect((await client.call('POST', `/vendas/${sale.id}/pagamentos`, { payments: [{ method: 'pix', amount: total - 1 }] })).status).toBe(422);
    const { taskId } = await client.json<{ taskId: number }>(
      'POST',
      `/vendas/${sale.id}/pagamentos`,
      { payments: [{ method: total % 100 === 13 ? 'pix' : 'debito', amount: total }] },
      202,
    );
    const pending = await client.json<{ done: boolean; progress: number }>('GET', `/tarefas/${taskId}`);
    expect(pending.done).toBe(false);
    clock = 10_000;
    const done = await client.json<{ done: boolean; result: { status: string } }>('GET', `/tarefas/${taskId}`);
    expect(done).toMatchObject({ done: true, result: { status: 'paga' } });
    expect((await client.json<{ status: string }>('GET', `/vendas/${sale.id}`)).status).toBe('paga');
    const after = await client.json<{ levels: { unitId: number; quantity: number }[] }>('GET', `/produtos/${product.id}`);
    expect(after.levels.find((l) => l.unitId === 1)!.quantity).toBe(product.stock - 2);
    const receipt = await client.call('GET', `/vendas/${sale.id}/recibo`);
    expect(receipt.headers.get('Content-Type')).toContain('text/html');
    expect(await receipt.text()).toContain(`Recibo nº ${sale.id}`);
  });
});
