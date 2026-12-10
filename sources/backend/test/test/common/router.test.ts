/*
 * O roteador no Node, com Request/Response nativos e o diário em memória.
 */
import { DEMO_PASSWORD, type Page, type UserSession } from 'petshop-shared-api';
import { describe, expect, it, vi } from 'vitest';
import { Client, newStore, signedIn, testApi } from '../support/helpers';

describe('sessão', () => {
  it('entra, sabe quem é e sai', async () => {
    const client = new Client(testApi());
    const response = await client.call('POST', '/sessao', { login: ' Ana ', password: DEMO_PASSWORD });
    expect(response.status).toBe(200);
    const session = (await response.json()) as UserSession;
    expect(session.user).toMatchObject({ login: 'ana', profile: 'gerente', initials: 'AR', unitIds: [1, 2, 3, 4] });
    expect(session.units.map((unit) => unit.state)).toEqual(['SP', 'SP', 'PR', 'MG']);
    client.token = session.token;
    expect((await client.json<UserSession>('GET', '/sessao')).user.login).toBe('ana');
    expect((await client.call('DELETE', '/sessao')).status).toBe(204);
  });

  it('credenciais erradas, pedido malformado e token inválido', async () => {
    const client = new Client(testApi());
    const wrong = await client.call('POST', '/sessao', { login: 'ana', password: 'x' });
    expect(wrong.status).toBe(401);
    expect(await wrong.json()).toEqual({ code: 'credenciais', message: 'Usuário ou senha inválidos.', reason: 'session.credentials_invalid' });
    expect((await client.call('POST', '/sessao', { login: 'ana' })).status).toBe(422);
    client.token = 'demo.99.abc';
    expect((await client.call('GET', '/sessao')).status).toBe(401);
    client.token = undefined;
    expect((await client.call('GET', '/tutores')).status).toBe(401);
  });

  it('os 24 usuários entram com a senha da demo; a senha trocada passa a valer', async () => {
    const client = await signedIn();
    const users = await client.json<{ login: string }[]>('GET', '/usuarios');
    expect(users).toHaveLength(24);
    for (const { login } of users) expect((await new Client(client.api).call('POST', '/sessao', { login, password: DEMO_PASSWORD })).status).toBe(200);
    const bruno = await signedIn(client.api, 'bruno');
    await bruno.json('PUT', '/usuarios/2', { password: 'nova-senha' });
    expect((await new Client(client.api).call('POST', '/sessao', { login: 'bruno', password: DEMO_PASSWORD })).status).toBe(401);
    expect((await new Client(client.api).call('POST', '/sessao', { login: 'bruno', password: 'nova-senha' })).status).toBe(200);
  });

  it('recuperar a senha aceita qualquer login informado', async () => {
    const client = new Client(testApi());
    expect((await client.call('POST', '/sessao/recuperar', { login: 'quem' })).status).toBe(204);
    expect((await client.call('POST', '/sessao/recuperar', {})).status).toBe(422);
  });
});

describe('roteamento', () => {
  it('sem rota: 404; método errado: 405; ambos no formato do contrato', async () => {
    const client = await signedIn();
    const response = await client.call('GET', '/nada');
    expect(response.status).toBe(404);
    expect(((await response.json()) as { code: string }).code).toBe('nao_encontrado');
    expect((await client.call('DELETE', '/unidades')).status).toBe(405);
  });

  it('perfil sem acesso: 403', async () => {
    const davi = await signedIn(testApi(), 'davi');
    expect((await davi.call('POST', '/produtos', { name: 'x' })).status).toBe(403);
  });
});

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

describe('persistência (diário)', () => {
  it('alteração sobrevive a outra instância (F5 / worker reiniciado); restaurar limpa', async () => {
    const store = newStore();
    const client = await signedIn(testApi(store));
    const created = await client.json<{ id: number }>(
      'POST',
      '/tutores',
      { name: 'Tutora Nova', cpf: '529.982.247-25', phones: ['(11) 98888-7777'], unitId: 1 },
      201,
    );
    expect(created.id).toBe(2401);
    await client.json('PUT', '/pets/1', { name: 'Renomeado' });

    const again = await signedIn(testApi(store));
    expect((await again.json<{ name: string }>('GET', '/tutores/2401')).name).toBe('Tutora Nova');
    expect((await again.json<{ name: string }>('GET', '/pets/1')).name).toBe('Renomeado');
    expect((await again.json<{ counts: { tutores: number }; journal: { changes: number } }>('GET', '/_demo/estado')).journal.changes).toBe(2);

    const restored = await again.json<{ counts: { tutores: number } }>('POST', '/_demo/restaurar');
    expect(restored.counts.tutores).toBe(2400);
    expect((await again.call('GET', '/tutores/2401')).status).toBe(404);
    const third = await signedIn(testApi(store));
    expect((await third.json<{ name: string }>('GET', '/pets/1')).name).not.toBe('Renomeado');
  });

  it('CPF repetido: 409; inválido: 422', async () => {
    const client = await signedIn();
    const existing = await client.json<{ cpf: string }>('GET', '/tutores/1');
    expect((await client.call('POST', '/tutores', { name: 'Outro', cpf: existing.cpf, phones: ['11988887777'] })).status).toBe(409);
    expect((await client.call('POST', '/tutores', { name: 'Outro', cpf: '111.111.111-11', phones: ['11988887777'] })).status).toBe(422);
  });

  it('foto enviada fica no diário e é servida', async () => {
    const store = newStore();
    const client = await signedIn(testApi(store));
    const form = new FormData();
    const png = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 1, 2, 3]);
    form.append('file', new File([png], 'foto.png', { type: 'image/png' }));
    const result = await client.json<{ files: { id: number }[]; pet: { photoIds: number[]; mainPhotoId: number; photoUrl: string } }>(
      'POST',
      '/pets/5/fotos',
      form,
      201,
    );
    const id = result.files[0]!.id;
    expect(result.pet).toMatchObject({ photoIds: [id], mainPhotoId: id, photoUrl: `arquivos/${id}` });
    const again = new Client(testApi(store));
    const file = await again.call('GET', `/arquivos/${id}`);
    expect(file.status).toBe(200);
    expect(file.headers.get('Content-Type')).toBe('image/png');
    expect(new Uint8Array(await file.arrayBuffer())).toEqual(png);
  });
});

describe('latência e falhas simuladas', () => {
  it('espera entre o mínimo e o máximo; imagens e _demo não esperam; falha 100% dá 500', async () => {
    const sleep = vi.fn(async (_ms: number) => {});
    const client = await signedIn(testApi(newStore(), { sleep }));
    await client.json('PUT', '/_demo/config', { latencyMin: 100, latencyMax: 300 });
    sleep.mockClear();
    await client.json('GET', '/unidades');
    expect(sleep).toHaveBeenCalledTimes(1);
    expect(sleep.mock.calls[0]![0]).toBeGreaterThanOrEqual(100);
    expect(sleep.mock.calls[0]![0]).toBeLessThanOrEqual(300);
    sleep.mockClear();
    expect((await client.call('GET', '/img/pet/1.svg')).status).toBe(200);
    expect(sleep).not.toHaveBeenCalled();
    expect((await client.call('PUT', '/_demo/config', { latencyMax: 50 })).status).toBe(400);

    await client.json('PUT', '/_demo/config', { latencyMin: 0, latencyMax: 0, failRate: 1 });
    const failed = await client.call('GET', '/unidades');
    expect(failed.status).toBe(500);
    expect(((await failed.json()) as { code: string }).code).toBe('falha_simulada');
    expect((await client.json<{ failRate: number }>('GET', '/_demo/config')).failRate).toBe(1);
  });
});

describe('agenda', () => {
  it('agendar, conflito ao mover (409), linha do tempo e horários livres', async () => {
    const client = await signedIn();
    const day = '2026-12-10';
    const slots = await client.json<{ professionalId: number; start: string; end: string }[]>('GET', `/agenda/livres?unidade=1&data=${day}&servicos=26`);
    expect(slots.length).toBeGreaterThan(0);
    const slot = slots[0]!;
    const visit = await client.json<{ id: number; status: string; end: string }>(
      'POST',
      '/agenda',
      { unitId: 1, petId: 1, serviceIds: [26], professionalId: slot.professionalId, start: slot.start },
      201,
    );
    expect(visit).toMatchObject({ status: 'agendado', end: slot.end });
    const again = await client.call('POST', '/agenda', { unitId: 1, petId: 2, serviceIds: [26], professionalId: slot.professionalId, start: slot.start });
    expect(again.status).toBe(409);

    const dayList = await client.json<{ id: number; professionalId: number; start: string; status: string; category: string }[]>(
      'GET',
      `/agenda?unidade=1&de=${day}&profissional=${slot.professionalId}`,
    );
    const other = dayList.find((v) => v.id !== visit.id && v.status !== 'cancelado' && v.category !== 'hospedagem')!;
    const move = await client.call('PATCH', `/agenda/${visit.id}`, { start: other.start });
    expect(move.status).toBe(409);
    expect(((await move.json()) as { code: string }).code).toBe('conflito');

    expect((await client.call('POST', `/agenda/${visit.id}/eventos`, { status: 'entregue' })).status).toBe(409);
    const confirmed = await client.json<{ status: string; events: { status: string }[] }>('POST', `/agenda/${visit.id}/eventos`, { status: 'confirmado' }, 201);
    expect(confirmed.status).toBe('confirmado');
    expect(confirmed.events.map((e) => e.status)).toEqual(['agendado', 'confirmado']);
  });

  it('intervalo grande demais: 400', async () => {
    const client = await signedIn();
    expect((await client.call('GET', '/agenda?unidade=1&de=2026-01-01&ate=2026-12-01')).status).toBe(400);
  });
});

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

describe('imagens, relatórios e saneamento', () => {
  it('SVG gerados (pet, produto, avatar, banner, unidade) e 404', async () => {
    const client = new Client(testApi());
    for (const path of [
      '/img/pet/1.svg',
      '/img/pet/3600.svg?v=2',
      '/img/produto/42.svg',
      '/img/avatar/1.svg',
      '/img/tutor/7.svg',
      '/img/banner/1.svg',
      '/img/unidade/2.svg',
    ]) {
      const response = await client.call('GET', path);
      expect(response.status, path).toBe(200);
      expect(response.headers.get('Content-Type')).toContain('image/svg+xml');
      expect(await response.text()).toMatch(/^<svg [\s\S]*<\/svg>$/);
    }
    expect((await client.call('GET', '/img/pet/99999.svg')).status).toBe(404);
    expect((await client.call('GET', '/img/pet/abc.svg')).status).toBe(404);
  });

  it('painel e todos os relatórios respondem', async () => {
    const client = await signedIn();
    const panel = await client.json<{ visits: { total: number }; occupancy: number; daily: unknown[] }>('GET', '/painel?unidade=1');
    expect(panel.visits.total).toBeGreaterThan(10);
    expect(panel.occupancy).toBeGreaterThan(0);
    expect(panel.daily).toHaveLength(30);
    const names = await client.json<string[]>('GET', '/relatorios');
    expect(names.length).toBeGreaterThanOrEqual(12);
    for (const name of names) {
      const query = name === 'peso' ? '?pet=1' : '';
      expect((await client.call('GET', `/relatorios/${name}${query}`)).status, name).toBe(200);
    }
  });

  it('prontuário: HTML saneado na entrada; só veterinário/gerente escreve', async () => {
    const client = await signedIn(testApi(), 'carla');
    const note = await client.json<{ html: string }>(
      'POST',
      '/pets/1/prontuario',
      { html: '<p onclick="x()">Ok<script>alert(1)</script><a href="javascript:x">l</a><img src=x onerror=y></p>' },
      201,
    );
    expect(note.html).toBe('<p>Ok<a>l</a><img src="x"></p>');
    const davi = await signedIn(client.api, 'davi');
    expect((await davi.call('POST', '/pets/1/prontuario', { html: 'x' })).status).toBe(403);
  });
});
