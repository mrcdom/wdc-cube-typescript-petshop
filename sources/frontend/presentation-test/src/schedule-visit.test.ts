/*
 * Agenda: o diálogo do atendimento (aberto do cartão ou por link colado), avançar a situação e gravar
 * observações, e trocar de atendimento pelo endereço.
 * O servidor é substituído nas ações da agenda (`mockAction`, ver `serve`).
 */
import { ScheduleScope, ScheduleVisitScope, type VisitRow } from 'petshop-frontend-presentation/schedule';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { holdCalls, screenOf, sessionOf, startPetshop, type Harness } from './harness';
import { DAY, serve, TODAY, visit } from './schedule.fixture';

const scheduleOf = (h: Harness) => screenOf(h) as ScheduleScope;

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
