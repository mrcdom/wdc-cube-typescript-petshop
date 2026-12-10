/*
 * Agenda: dia e semana com os filtros no endereço, remarcar arrastando (otimista; volta no 409),
 * situações pelo menu do cartão, o diálogo do atendimento e o assistente de novo agendamento.
 * O servidor é substituído nas ações da agenda (`mockAction`, ver `serve`).
 */
import { ApiError } from 'petshop-frontend-presentation/domain';
import { RestrictedScope } from 'petshop-frontend-presentation/restricted';
import {
  addDays,
  assignLanes,
  ScheduleNewScope,
  ScheduleScope,
  ScheduleVisitScope,
  weekLabel,
  weekStart,
  type VisitRow,
} from 'petshop-frontend-presentation/schedule';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { holdCalls, screenOf, sessionOf, startPetshop, type Harness } from './harness';
import { DAY, serve, SLOTS, TODAY, visit } from './schedule.fixture';

/** Texto sem os espaços inquebráveis do formatador de moeda. */
const plain = (text: string | undefined) => text?.replace(/\s/g, ' ');
const scheduleOf = (h: Harness) => screenOf(h) as ScheduleScope;
const cardsOf = (scope: ScheduleScope) => scope.columns.map((c) => `${c.title}: ${c.cards.map((card) => card.id).join(',')}`);

let visits: VisitRow[];
let server: ReturnType<typeof serve>;

beforeEach(() => {
  visits = [
    visit(1, `${DAY}T09:00`, `${DAY}T10:00`, 11),
    visit(2, `${DAY}T09:30`, `${DAY}T10:30`, 11),
    visit(3, `${DAY}T11:00`, `${DAY}T11:30`, 10, { serviceIds: [3], category: 'consulta', serviceNames: ['Consulta clínica'], color: '#e0803a' }),
    visit(4, `${DAY}T15:00`, `${DAY}T16:00`, 11, { status: 'cancelado' }),
  ];
  server = serve(visits);
});

afterEach(() => vi.restoreAllMocks());

describe('vocabulário', () => {
  it('faixas: sobrepostos lado a lado, grupos independentes', () => {
    expect(assignLanes([{ start: 0, end: 60 }, { start: 30, end: 90 }, { start: 60, end: 120 }, { start: 200, end: 230 }])).toEqual([
      { lane: 0, lanes: 2 },
      { lane: 1, lanes: 2 },
      { lane: 0, lanes: 2 },
      { lane: 0, lanes: 1 },
    ]);
  });

  it('semana de segunda a domingo', () => {
    expect(weekStart('2026-12-04')).toBe('2026-11-30');
    expect(weekStart('2026-12-06')).toBe('2026-11-30');
    expect(weekLabel('2026-12-04')).toBe('30 de novembro a 6 de dezembro de 2026');
  });
});

describe('agenda', () => {
  it('link colado: o dia, uma coluna por profissional, cartões em faixas e o endereço mantido', async () => {
    const h = await startPetshop(`/loja/agenda?aga=${DAY}`, { session: sessionOf('gerente') });
    const scope = scheduleOf(h);
    expect(scope).toBeInstanceOf(ScheduleScope);
    expect(h.history.token).toBe(`/loja/agenda?aga=${DAY}`);
    expect(server.list).toHaveBeenCalledWith(expect.objectContaining({ unitId: 1, from: DAY, to: DAY }));
    // Edu trabalha em duas unidades e não tem atendimento aqui: fica de fora
    expect(cardsOf(scope)).toEqual(['Carla: 3', 'Davi: 1,2']);
    const [first, second] = scope.columns[1]!.cards;
    expect([first!.lane, first!.lanes, second!.lane, second!.lanes]).toEqual([0, 2, 1, 2]);
    expect(scope.summary).toBe('3 atendimentos · 1 cancelado');
    expect(scope.dayStart).toBe(8 * 60);
    expect(scope.dayEnd).toBe(18 * 60);
    expect(scope.canCreate).toBe(true);
    h.release();
  });

  it('semana: sete colunas de segunda a domingo', async () => {
    const h = await startPetshop(`/loja/agenda?aga=${DAY}&agb=semana`, { session: sessionOf() });
    const scope = scheduleOf(h);
    expect(scope.columns).toHaveLength(7);
    expect(scope.columns[0]!.day).toBe(weekStart(DAY));
    expect(scope.dateLabel).toBe(weekLabel(DAY));
    expect(server.list).toHaveBeenCalledWith(expect.objectContaining({ from: weekStart(DAY), to: addDays(weekStart(DAY), 6) }));
    h.release();
  });

  it('parâmetros inválidos saem do endereço', async () => {
    const h = await startPetshop('/loja/agenda?aga=2026-13-40&agb=mes&agc=abc&agd=xpto', { session: sessionOf() });
    expect(h.history.token).toBe('/loja/agenda');
    expect(scheduleOf(h).date).toBeUndefined();
    expect(scheduleOf(h).shownDate).toBe(TODAY);
    h.release();
  });

  it('andar, hoje, visão e filtros: estado + endereço, sem trocar de tela', async () => {
    const h = await startPetshop(`/loja/agenda?aga=${DAY}`, { session: sessionOf() });
    const scope = scheduleOf(h);
    await scope.onShift(1);
    await h.settle();
    expect(h.history.token).toBe(`/loja/agenda?aga=${addDays(DAY, 1)}`);
    await scope.onPickView('semana');
    await h.settle();
    expect(h.history.token).toBe(`/loja/agenda?aga=${addDays(DAY, 1)}&agb=semana`);
    const davi = scope.professionals.findIndex((o) => o.value === 11);
    await scope.onPickProfessional(davi);
    await scope.onPickKind(scope.kinds.findIndex((o) => o.value === 'banho'));
    await h.settle();
    expect(h.history.token).toBe(`/loja/agenda?aga=${addDays(DAY, 1)}&agb=semana&agc=11&agd=banho`);
    expect(server.list).toHaveBeenCalledWith(expect.objectContaining({ professionalId: 11, kind: 'banho' }));
    await scope.onToday();
    await h.settle();
    expect(h.history.token).toBe('/loja/agenda?agb=semana&agc=11&agd=banho');
    expect(screenOf(h)).toBe(scope);
    h.release();
  });

  it('respostas que se cruzam: fica a do último pedido (regra 6)', async () => {
    const h = await startPetshop(`/loja/agenda?aga=${DAY}`, { session: sessionOf() });
    const scope = scheduleOf(h);
    const held = holdCalls(server.api, 'list');
    await scope.onShift(1); // um dia: sem atendimentos
    await scope.onShift(-1); // volta ao dia com atendimentos
    await h.settle();
    const [a, b, c, d] = held.calls;
    // libera ao contrário: a resposta do primeiro pedido chega por último
    c!.release();
    d!.release();
    await h.settle();
    a!.release();
    b!.release();
    await h.settle();
    held.restore();
    expect(cardsOf(scope)).toEqual(['Carla: 3', 'Davi: 1,2']);
    h.release();
  });

  it('a unidade trocada na casca recarrega a agenda', async () => {
    const h = await startPetshop(`/loja/agenda?aga=${DAY}`, { session: sessionOf() });
    await (h.scope.body as RestrictedScope).onSelectUnit(2);
    await h.settle();
    expect(server.list).toHaveBeenCalledWith(expect.objectContaining({ unitId: 2, from: DAY }));
    expect(scheduleOf(h).total).toBe(0);
    h.release();
  });

  it('banho e tosa vê só a própria coluna e não agenda', async () => {
    const session = sessionOf('banho_tosa');
    session.user.id = 11;
    const h = await startPetshop(`/loja/agenda?aga=${DAY}`, { session });
    const scope = scheduleOf(h);
    expect(cardsOf(scope)).toEqual(['Davi: 1,2']);
    expect(scope.canCreate).toBe(false);
    expect(scope.canFilterProfessional).toBe(false);
    expect(scope.columns[0]!.cards[0]!.movable).toBe(false);
    h.release();
  });
});

describe('reagendar arrastando', () => {
  it('o cartão vai na hora para o lugar novo e fica com a resposta do servidor', async () => {
    const h = await startPetshop(`/loja/agenda?aga=${DAY}`, { session: sessionOf() });
    const scope = scheduleOf(h);
    let finish = (_row: VisitRow) => {};
    server.move.mockImplementation((id, start, professionalId) => new Promise((resolve) => (finish = () => resolve({ ...visits.find((v) => v.id === id)!, start, end: `${DAY}T15:00`, professionalId, professionalName: 'Carla' }))));
    const carla = scope.columns[0]!;
    const moving = carla.onDropVisit(1, 14 * 60 + 7); // 14:07 encaixa em 14:00
    await h.settle();
    expect(cardsOf(scope)).toEqual(['Carla: 3,1', 'Davi: 2']);
    const card = carla.cards.find((c) => c.id === 1)!;
    expect(card.pending).toBe(true);
    expect(card.timeLabel).toBe('14:00 – 15:00');
    expect(server.move).toHaveBeenCalledWith(1, `${DAY}T14:00`, 10);
    finish(visits[0]!);
    await moving;
    await h.settle();
    expect(card.pending).toBe(false);
    expect(card.professionalName).toBe('Carla');
    expect(h.history.token).toBe(`/loja/agenda?aga=${DAY}`);
    h.release();
  });

  it('conflito (409): o cartão volta e o motivo aparece', async () => {
    const h = await startPetshop(`/loja/agenda?aga=${DAY}`, { session: sessionOf() });
    const scope = scheduleOf(h);
    server.move.mockRejectedValue(new ApiError(409, { code: 'conflito', message: 'Conflito: Davi já tem atendimento das 09:00 às 10:00.' }));
    const card = scope.columns[1]!.cards.find((c) => c.id === 2)!;
    await scope.columns[1]!.onDropVisit(2, 9 * 60);
    await h.settle();
    expect(cardsOf(scope)).toEqual(['Carla: 3', 'Davi: 1,2']);
    expect(scope.columns[1]!.cards.find((c) => c.id === 2)).toBe(card); // o mesmo cartão (regra 16)
    expect(card.timeLabel).toBe('09:30 – 10:30');
    expect(card.pending).toBe(false);
    expect(h.scope.alert?.title).toBe('Não foi possível remarcar');
    expect(h.scope.alert?.message).toContain('Conflito');
    h.release();
  });

  it('na semana, soltar noutro dia muda a data e mantém o profissional', async () => {
    const h = await startPetshop(`/loja/agenda?aga=${DAY}&agb=semana`, { session: sessionOf() });
    const scope = scheduleOf(h);
    server.move.mockImplementation(async (id, start, professionalId) => ({ ...visits.find((v) => v.id === id)!, start, end: start.replace('10:00', '11:00'), professionalId }));
    const next = scope.columns.find((c) => c.day === addDays(DAY, 1)) ?? scope.columns[0]!;
    await next.onDropVisit(1, 10 * 60);
    await h.settle();
    expect(server.move).toHaveBeenCalledWith(1, `${next.day}T10:00`, 11);
    h.release();
  });
});

describe('menu do cartão', () => {
  it('as próximas situações e o avanço', async () => {
    const h = await startPetshop(`/loja/agenda?aga=${DAY}`, { session: sessionOf() });
    const scope = scheduleOf(h);
    const card = scope.columns[1]!.cards[0]!;
    expect(card.steps.map((s) => s.status)).toEqual(['confirmado', 'em_atendimento', 'cancelado']);
    server.advance.mockImplementation(async (id, status) => ({ ...visits.find((v) => v.id === id)!, status }));
    await card.onAdvance('confirmado');
    await h.settle();
    expect(card.status).toBe('confirmado');
    expect(card.statusLabel).toBe('Confirmado');
    expect(card.steps.map((s) => s.status)).toEqual(['em_atendimento', 'cancelado']);
    h.release();
  });
});

describe('atendimento (diálogo)', () => {
  it('do cartão: abre com a linha em mãos e fecha sem recarregar a agenda (regra 17)', async () => {
    const h = await startPetshop(`/loja/agenda?aga=${DAY}`, { session: sessionOf() });
    const scope = scheduleOf(h);
    const loads = server.list.mock.calls.length;
    await scope.columns[0]!.cards[0]!.onOpen();
    await h.settle();
    expect(h.history.token).toBe(`/loja/agenda/atendimento?aga=${DAY}&ata=3`);
    const dialog = h.scope.dialog as ScheduleVisitScope;
    expect(dialog).toBeInstanceOf(ScheduleVisitScope);
    expect(dialog.title).toBe('Atendimento nº 3');
    expect(dialog.servicesLabel).toBe('Consulta clínica');
    expect(dialog.timeline[0]!.who).toBe('Ana');
    await dialog.onClose();
    await h.settle();
    expect(h.history.token).toBe(`/loja/agenda?aga=${DAY}`);
    expect(h.scope.dialog).toBeUndefined();
    expect(server.list.mock.calls.length).toBe(loads);
    expect(screenOf(h)).toBe(scope);
    h.release();
  });

  it('link colado: busca pelo id; inexistente mostra a falha; sem id volta à agenda', async () => {
    let h = await startPetshop(`/loja/agenda/atendimento?aga=${DAY}&ata=2`, { session: sessionOf() });
    expect(server.get).toHaveBeenCalledWith(2);
    expect((h.scope.dialog as ScheduleVisitScope).petName).toBe('Pet 2');
    h.release();

    h = await startPetshop(`/loja/agenda/atendimento?ata=99`, { session: sessionOf() });
    expect((h.scope.dialog as ScheduleVisitScope).failure).toBe('O atendimento nº 99 não existe.');
    h.release();

    h = await startPetshop(`/loja/agenda/atendimento?aga=${DAY}`, { session: sessionOf() });
    expect(h.history.token).toBe(`/loja/agenda?aga=${DAY}`);
    expect(h.scope.dialog).toBeUndefined();
    h.release();
  });

  it('avançar a situação e gravar observações avisam a agenda', async () => {
    const h = await startPetshop(`/loja/agenda/atendimento?aga=${DAY}&ata=1`, { session: sessionOf() });
    const dialog = h.scope.dialog as ScheduleVisitScope;
    const loads = server.list.mock.calls.length;
    server.advance.mockImplementation(async (id, status) => {
      const row = visits.find((v) => v.id === id)!;
      return { ...row, status, events: [...row.events, { at: `${TODAY}T09:00`, status, userId: 10, note: '' }] };
    });
    await dialog.onAdvance('em_atendimento');
    await h.settle();
    expect(dialog.status).toBe('em_atendimento');
    expect(dialog.steps.map((s) => s.status)).toEqual(['pronto']);
    expect(dialog.timeline[0]!.statusLabel).toBe('Em atendimento');
    expect(dialog.timeline[0]!.who).toBe('Carla');
    expect(server.list.mock.calls.length).toBeGreaterThan(loads);

    server.saveNotes.mockImplementation(async (id, notes) => ({ ...visits.find((v) => v.id === id)!, notes }));
    dialog.onSyncNotes('Cuidado com as orelhas.');
    expect(dialog.notesChanged).toBe(true);
    await dialog.onSaveNotes();
    await h.settle();
    expect(server.saveNotes).toHaveBeenCalledWith(1, 'Cuidado com as orelhas.');
    expect(dialog.notes).toBe('Cuidado com as orelhas.');
    expect(dialog.notesChanged).toBe(false);
    h.release();
  });
});

describe('atendimento: outro pelo endereço', () => {
  it('o rascunho das observações não passa a outro atendimento; o mesmo pet mostra o atendimento certo', async () => {
    visits.push(visit(5, `${DAY}T16:00`, `${DAY}T17:00`, 11, { petId: 101, notes: 'Do 5.' }));
    const h = await startPetshop(`/loja/agenda/atendimento?aga=${DAY}&ata=1`, { session: sessionOf() });
    const dialog = h.scope.dialog as ScheduleVisitScope;
    dialog.onSyncNotes('Rascunho do 1.');
    // o 5 é do mesmo pet do 1 e está na agenda: aparece já, sem esperar a carga
    const get = holdCalls(server.api, 'get');
    h.history.navigate(`/loja/agenda/atendimento?aga=${DAY}&ata=5`);
    await h.settle();
    expect(h.scope.dialog).toBe(dialog);
    expect(dialog.start).toBe(`${DAY}T16:00`);
    expect(dialog.notesDraft).toBe('Do 5.');
    get.releaseAll();
    get.restore();
    await h.settle();
    expect(dialog.notesDraft).toBe('Do 5.');
    h.release();
  });
});

describe('novo agendamento (assistente)', () => {
  it('passo a passo: tutor, pet, serviços, horário e confirmação', async () => {
    const h = await startPetshop(`/loja/agenda?aga=${DAY}`, { session: sessionOf('recepcao') });
    await scheduleOf(h).onNew();
    await h.settle();
    const wizard = h.scope.dialog as ScheduleNewScope;
    expect(wizard).toBeInstanceOf(ScheduleNewScope);
    expect(h.history.token).toBe(`/loja/agenda/novo?aga=${DAY}`);
    expect(wizard.step).toBe(1);
    expect(wizard.date).toBe(DAY);

    expect(await wizard.findCustomers('mar')).toEqual([{ id: 7, label: 'Maria Souza · (11) 91234-5678' }]);
    await wizard.onPickCustomer(7);
    await h.settle();
    expect(h.history.token).toBe(`/loja/agenda/novo?aga=${DAY}&ana=2&anb=7`);
    expect(wizard.pets.map((p) => p.name)).toEqual(['Rex', 'Mia']);

    await wizard.onPickPet(22);
    await h.settle();
    expect(wizard.step).toBe(3);
    // preço pelo porte do pet (P)
    expect(plain(wizard.serviceChoices[0]!.label)).toBe('Banho tradicional · 1h · R$ 45,00');

    await wizard.onPickServices([1, 2]);
    await h.settle();
    expect(plain(wizard.servicesSummary)).toBe('2 serviços · 1h 15min · R$ 65,00');
    expect(wizard.reachable).toBe(4);
    await wizard.onStep(4);
    await h.settle();
    expect(server.free).toHaveBeenCalledWith(1, DAY, [1, 2]);
    expect(wizard.slotGroups.map((g) => g.slots.map((s) => s.label))).toEqual([['09:00', '14:00']]);
    wizard.onSyncFromTime('12:00');
    expect(wizard.slotGroups.map((g) => g.slots.map((s) => s.label))).toEqual([['14:00']]);

    await wizard.onPickSlot(11, `${DAY}T14:00`);
    await h.settle();
    expect(wizard.step).toBe(5);
    expect(h.history.token).toBe(`/loja/agenda/novo?aga=${DAY}&ana=5&anb=7&anc=22&and=1,2&ane=${DAY}T14:00&anf=11`);
    expect(wizard.professionalName).toBe('Davi');

    const loads = server.list.mock.calls.length;
    server.create.mockResolvedValue(visit(9, `${DAY}T14:00`, `${DAY}T15:15`, 11));
    wizard.onSyncNotes('Primeira visita.');
    await wizard.onConfirm();
    await h.settle();
    expect(server.create).toHaveBeenCalledWith({ unitId: 1, petId: 22, serviceIds: [1, 2], professionalId: 11, start: `${DAY}T14:00`, notes: 'Primeira visita.' });
    expect(h.history.token).toBe(`/loja/agenda?aga=${DAY}`);
    expect(h.scope.dialog).toBeUndefined();
    expect(server.list.mock.calls.length).toBeGreaterThan(loads);
    h.release();
  });

  it('link colado com o rascunho: volta ao passo, validado contra o que já foi escolhido', async () => {
    let h = await startPetshop(`/loja/agenda/novo?aga=${DAY}&ana=5&anb=7&anc=21&and=1&ane=${DAY}T09:00&anf=11`, { session: sessionOf() });
    let wizard = h.scope.dialog as ScheduleNewScope;
    expect(wizard.step).toBe(5);
    expect(wizard.startLabel).toContain('09:00 – 10:00');
    expect(wizard.petInfo?.name).toBe('Rex');
    h.release();

    // sem pet o passo não passa do 2; tutor que não existe recomeça
    h = await startPetshop(`/loja/agenda/novo?ana=5&anb=7`, { session: sessionOf() });
    expect((h.scope.dialog as ScheduleNewScope).step).toBe(2);
    expect(h.history.token).toBe('/loja/agenda/novo?ana=2&anb=7');
    h.release();

    h = await startPetshop(`/loja/agenda/novo?ana=3&anb=8&anc=21`, { session: sessionOf() });
    wizard = h.scope.dialog as ScheduleNewScope;
    expect(wizard.step).toBe(1);
    expect(h.history.token).toBe('/loja/agenda/novo');
    h.release();
  });

  it('serviços de equipes diferentes não passam do passo 3', async () => {
    const h = await startPetshop(`/loja/agenda/novo?ana=3&anb=7&anc=21`, { session: sessionOf() });
    const wizard = h.scope.dialog as ScheduleNewScope;
    await wizard.onPickServices([1, 3]);
    await h.settle();
    expect(wizard.servicesError).toContain('uma equipe só');
    expect(wizard.reachable).toBe(3);
    await wizard.onStep(4);
    expect(wizard.step).toBe(3);

    // corrigida a escolha, o aviso sai e o passo seguinte abre (antes, o aviso velho travava o passo)
    await wizard.onPickServices([1]);
    await h.settle();
    expect(wizard.servicesError).toBe('');
    expect(wizard.reachable).toBe(4);
    h.release();
  });

  it('Voltar do navegador a outro horário já escolhido: o profissional segue o horário', async () => {
    server.free.mockResolvedValue([...SLOTS, { professionalId: 10, professionalName: 'Carla', start: `${DAY}T10:00`, end: `${DAY}T11:00` }]);
    const base = `/loja/agenda/novo?aga=${DAY}&ana=5&anb=7&anc=21&and=1`;
    const h = await startPetshop(`${base}&ane=${DAY}T09:00&anf=11`, { session: sessionOf() });
    const wizard = h.scope.dialog as ScheduleNewScope;
    expect(wizard.professionalName).toBe('Davi');
    await wizard.onPickSlot(10, `${DAY}T10:00`);
    await h.settle();
    expect(wizard.professionalName).toBe('Carla');

    h.history.navigate(`${base}&ane=${DAY}T09:00&anf=11`);
    await h.settle();
    expect(h.scope.dialog).toBe(wizard);
    expect(wizard.start).toBe(`${DAY}T09:00`);
    expect(wizard.professionalName).toBe('Davi');
    expect(wizard.summaryRows.find(([name]) => name === 'Profissional')?.[1]).toBe('Davi');
    h.release();
  });

  it('horário tomado nesse meio-tempo (409): volta aos horários recarregados, com o motivo', async () => {
    const h = await startPetshop(`/loja/agenda/novo?aga=${DAY}&ana=5&anb=7&anc=21&and=1&ane=${DAY}T09:00&anf=11`, { session: sessionOf() });
    const wizard = h.scope.dialog as ScheduleNewScope;
    const frees = server.free.mock.calls.length;
    server.create.mockRejectedValue(new ApiError(409, { code: 'conflito', message: 'Conflito: Davi já tem atendimento das 09:00 às 10:00.' }));
    await wizard.onConfirm();
    await h.settle();
    expect(wizard.step).toBe(4);
    expect(wizard.error).toContain('Conflito');
    expect(wizard.start).toBeUndefined();
    expect(server.free.mock.calls.length).toBeGreaterThan(frees);
    expect(h.history.token).toBe(`/loja/agenda/novo?aga=${DAY}&ana=4&anb=7&anc=21&and=1`);
    h.release();
  });

  it('quem não agenda é devolvido à agenda', async () => {
    const h = await startPetshop(`/loja/agenda/novo?aga=${DAY}`, { session: sessionOf('banho_tosa') });
    expect(h.history.token).toBe(`/loja/agenda?aga=${DAY}`);
    expect(h.scope.dialog).toBeUndefined();
    h.release();
  });

  it('cancelar não avisa a agenda', async () => {
    const h = await startPetshop(`/loja/agenda?aga=${DAY}`, { session: sessionOf() });
    const loads = server.list.mock.calls.length;
    await scheduleOf(h).onNew();
    await h.settle();
    await (h.scope.dialog as ScheduleNewScope).onClose();
    await h.settle();
    expect(h.history.token).toBe(`/loja/agenda?aga=${DAY}`);
    expect(server.list.mock.calls.length).toBe(loads);
    h.release();
  });
});
