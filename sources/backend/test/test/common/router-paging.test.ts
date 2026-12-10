/*
 * O roteador no Node (paginação, ordenação e filtros no servidor), com Request/Response nativos e o diário em memória.
 */
import { type Page } from 'petshop-shared-api';
import { describe, expect, it } from 'vitest';
import { signedIn } from '../support/helpers';

describe('paginação, ordenação e filtros no servidor', () => {
  it('produtos: página, tamanho, ordem e teto da página', async () => {
    const client = await signedIn();
    const page = await client.json<Page<{ price: number; name: string }>>('GET', '/produtos?page=2&size=50&sort=price:desc');
    expect(page).toMatchObject({ total: 5000, page: 2, size: 50 });
    expect(page.items).toHaveLength(50);
    const prices = page.items.map((p) => p.price);
    expect(prices).toEqual([...prices].sort((a, b) => b - a));
    const first = await client.json<Page<{ price: number }>>('GET', '/produtos?size=50&sort=price:desc');
    expect(first.items.at(-1)!.price).toBeGreaterThanOrEqual(page.items[0]!.price);
    const last = await client.json<Page<unknown>>('GET', '/produtos?page=999&size=100');
    expect(last).toMatchObject({ page: 49 });
    expect(last.items).toHaveLength(100);
  });

  it('erros de paginação e ordenação: 400', async () => {
    const client = await signedIn();
    expect((await client.call('GET', '/produtos?size=30')).status).toBe(400);
    expect((await client.call('GET', '/produtos?sort=senha:asc')).status).toBe(400);
    expect((await client.call('GET', '/produtos?sort=price')).status).toBe(400);
    expect((await client.call('GET', '/produtos?page=-1')).status).toBe(400);
  });

  it('busca sem acento e sem caixa; categoria com as descendentes; tags; faixa de preço; estoque', async () => {
    const client = await signedIn();
    const racao = await client.json<Page<{ name: string; categoryPath: string[]; tags: string[]; price: number; stockStatus: string }>>(
      'GET',
      '/produtos?q=RACAO%20filhotes&size=100',
    );
    expect(racao.total).toBeGreaterThan(0);
    expect(racao.items.every((p) => /ração/i.test(p.name) && /filhote/i.test(`${p.name} ${p.categoryPath.join(' ')}`))).toBe(true);
    const categories = await client.json<{ id: number; name: string; parentId: number | null }[]>('GET', '/categorias');
    const food = categories.find((c) => c.name === 'Alimentação')!;
    const inFood = await client.json<Page<{ categoryPath: string[] }>>('GET', `/produtos?categoria=${food.id}&size=100`);
    expect(inFood.total).toBeGreaterThan(500);
    expect(inFood.items.every((p) => p.categoryPath[0] === 'Alimentação')).toBe(true);
    const tagged = await client.json<Page<{ tags: string[] }>>('GET', '/produtos?tags=gatos,premium&size=100');
    expect(tagged.total).toBeGreaterThan(0);
    expect(tagged.items.every((p) => p.tags.includes('gatos') && p.tags.includes('premium'))).toBe(true);
    const ranged = await client.json<Page<{ price: number }>>('GET', '/produtos?preco=10..20.5&size=100');
    expect(ranged.items.every((p) => p.price >= 1000 && p.price <= 2050)).toBe(true);
    const alerts = await client.json<Page<{ stockStatus: string }>>('GET', '/produtos?estoque=alerta&unidade=1&size=100');
    expect(alerts.total).toBeGreaterThan(100);
    expect(alerts.items.every((p) => p.stockStatus !== 'ok')).toBe(true);
  });

  it('tutores e pets: busca, situação e ordem por coluna juntada', async () => {
    const client = await signedIn();
    const debtors = await client.json<Page<{ situation: string; balance: number }>>('GET', '/tutores?situacao=devedor&size=100');
    expect(debtors.total).toBeGreaterThan(10);
    expect(debtors.items.every((c) => c.situation === 'devedor' && c.balance < 0)).toBe(true);
    const pets = await client.json<Page<{ customerName: string; speciesId: string }>>('GET', '/pets?especie=gato&sort=customerName:asc&size=25');
    expect(pets.items.every((p) => p.speciesId === 'gato')).toBe(true);
    const names = pets.items.map((p) => p.customerName);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, 'pt-BR', { sensitivity: 'base' })));
  });

  it('vendas: período, forma e soma', async () => {
    const client = await signedIn();
    const pix = await client.json<Page<{ methods: string[]; at: string }> & { sum: number }>('GET', '/vendas?periodo=7d&forma=pix&size=100');
    expect(pix.total).toBeGreaterThan(50);
    expect(pix.items.every((s) => s.methods.includes('pix') && s.at >= '2026-11-28')).toBe(true);
    expect(pix.sum).toBeGreaterThan(0);
  });
});
