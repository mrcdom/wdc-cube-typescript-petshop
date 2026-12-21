/*
 * Schedule: the new booking wizard.
 * The server is replaced in the schedule actions (`mockAction`, see `serve`).
 */
import { ApiError } from 'petshop-frontend-presentation/domain';
import { addDays, ScheduleNewScope, ScheduleScope, type VisitRow } from 'petshop-frontend-presentation/schedule';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FreeSlotQuery } from 'petshop-shared-api';
import { holdAction, screenOf, sessionOf, startPetshop, type Harness } from './harness';
import { DAY, serve, SLOTS, visit } from './schedule.fixture';

/** Text without the currency formatter's non-breaking spaces. */
const plain = (text: string | undefined) => text?.replace(/\s/g, ' ');
const scheduleOf = (h: Harness) => screenOf(h) as ScheduleScope;

let visits: VisitRow[];
let server: ReturnType<typeof serve>;

beforeEach(() => {
  visits = [
    visit(1, `${DAY}T09:00`, `${DAY}T10:00`, 11),
    visit(2, `${DAY}T09:30`, `${DAY}T10:30`, 11),
    visit(3, `${DAY}T11:00`, `${DAY}T11:30`, 10, { serviceIds: [3], category: 'consultation', serviceNames: ['Consulta clínica'], color: '#e0803a' }),
    visit(4, `${DAY}T15:00`, `${DAY}T16:00`, 11, { status: 'cancelled' }),
  ];
  server = serve(visits);
});

afterEach(() => vi.restoreAllMocks());
describe('new booking (wizard)', () => {
  it('step by step: customer, pet, services, time and confirmation', async () => {
    const h = await startPetshop(`/store/schedule?aga=${DAY}`, { session: sessionOf('receptionist') });
    await scheduleOf(h).onNew();
    await h.settle();
    const wizard = h.scope.dialog as ScheduleNewScope;
    expect(wizard).toBeInstanceOf(ScheduleNewScope);
    expect(h.history.token).toBe(`/store/schedule/new?aga=${DAY}`);
    expect(wizard.step).toBe(1);
    expect(wizard.date).toBe(DAY);

    expect(await wizard.findCustomers('mar')).toEqual([{ id: 7, label: 'Maria Souza · (11) 91234-5678' }]);
    await wizard.onPickCustomer(7);
    await h.settle();
    expect(h.history.token).toBe(`/store/schedule/new?aga=${DAY}&ana=2&anb=7`);
    expect(wizard.pets.map((p) => p.name)).toEqual(['Rex', 'Mia']);

    await wizard.onPickPet(22);
    await h.settle();
    expect(wizard.step).toBe(3);
    // price by the pet's size (P)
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
    expect(h.history.token).toBe(`/store/schedule/new?aga=${DAY}&ana=5&anb=7&anc=22&and=1,2&ane=${DAY}T14:00&anf=11`);
    expect(wizard.professionalName).toBe('Davi');

    const loads = server.list.mock.calls.length;
    server.create.mockResolvedValue(visit(9, `${DAY}T14:00`, `${DAY}T15:15`, 11));
    wizard.onSyncNotes('Primeira visita.');
    await wizard.onConfirm();
    await h.settle();
    expect(server.create).toHaveBeenCalledWith({
      unitId: 1,
      petId: 22,
      serviceIds: [1, 2],
      professionalId: 11,
      start: `${DAY}T14:00`,
      notes: 'Primeira visita.',
    });
    expect(h.history.token).toBe(`/store/schedule?aga=${DAY}`);
    expect(h.scope.dialog).toBeUndefined();
    expect(server.list.mock.calls.length).toBeGreaterThan(loads);
    h.release();
  });

  it('pasted link with the draft: back to the step, validated against what was already chosen', async () => {
    let h = await startPetshop(`/store/schedule/new?aga=${DAY}&ana=5&anb=7&anc=21&and=1&ane=${DAY}T09:00&anf=11`, { session: sessionOf() });
    let wizard = h.scope.dialog as ScheduleNewScope;
    expect(wizard.step).toBe(5);
    expect(wizard.startLabel).toContain('09:00 – 10:00');
    expect(wizard.petInfo?.name).toBe('Rex');
    h.release();

    // without a pet the step does not go past 2; a customer that does not exist starts over
    h = await startPetshop(`/store/schedule/new?ana=5&anb=7`, { session: sessionOf() });
    expect((h.scope.dialog as ScheduleNewScope).step).toBe(2);
    expect(h.history.token).toBe('/store/schedule/new?ana=2&anb=7');
    h.release();

    h = await startPetshop(`/store/schedule/new?ana=3&anb=8&anc=21`, { session: sessionOf() });
    wizard = h.scope.dialog as ScheduleNewScope;
    expect(wizard.step).toBe(1);
    expect(h.history.token).toBe('/store/schedule/new');
    // the customer that does not exist left after its answer, in place: Back does not land on the link again
    expect(h.history.tokens).toEqual(['/store/schedule/new?ana=3&anb=8&anc=21', '/store/schedule/new']);
    expect(h.history.entries).toEqual(['/store/schedule/new']);
    h.release();
  });

  it('services from different teams do not get past step 3', async () => {
    const h = await startPetshop(`/store/schedule/new?ana=3&anb=7&anc=21`, { session: sessionOf() });
    const wizard = h.scope.dialog as ScheduleNewScope;
    await wizard.onPickServices([1, 3]);
    await h.settle();
    expect(wizard.servicesError).toContain('uma equipe só');
    expect(wizard.reachable).toBe(3);
    await wizard.onStep(4);
    expect(wizard.step).toBe(3);

    // with the choice fixed, the notice goes and the next step opens (before, the old notice locked the step)
    await wizard.onPickServices([1]);
    await h.settle();
    expect(wizard.servicesError).toBe('');
    expect(wizard.reachable).toBe(4);
    h.release();
  });

  it('browser Back to another time already chosen: the professional follows the time', async () => {
    server.free.mockResolvedValue([...SLOTS, { professionalId: 10, professionalName: 'Carla', start: `${DAY}T10:00`, end: `${DAY}T11:00` }]);
    const base = `/store/schedule/new?aga=${DAY}&ana=5&anb=7&anc=21&and=1`;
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

  it('the times wait outside the turns: the wizard answers meanwhile, and the times of the last date asked for win', async () => {
    const h = await startPetshop(`/store/schedule/new?aga=${DAY}&ana=4&anb=7&anc=21&and=1`, { session: sessionOf() });
    const wizard = h.scope.dialog as ScheduleNewScope;
    expect(wizard.step).toBe(4);
    const later = addDays(DAY, 1);
    const latest = addDays(DAY, 2);
    server.free.mockImplementation(async (_unitId, date) => [{ professionalId: 11, professionalName: 'Davi', start: `${date}T10:00`, end: `${date}T11:00` }]);
    const held = holdAction(FreeSlotQuery);
    try {
      await wizard.onPickDate(later);
      await h.settle();
      expect(wizard.slotsLoading).toBe(true);
      // the next click is not held by the times on their way
      await wizard.onPickDate(latest);
      await h.settle();
      expect(held.calls.map((call) => call.action.date)).toEqual([later, latest]);
      held.calls[1]!.release();
      await h.settle();
      expect(wizard.slotsLoading).toBe(false);
      // the older answer arrives last: a newer deliver under the key dropped it, so the times at hand are still the latest date's
      held.calls[0]!.release();
      await h.settle();
    } finally {
      held.restore();
    }
    expect(wizard.date).toBe(latest);
    expect(wizard.slotGroups.map((g) => g.slots.map((s) => s.label))).toEqual([['10:00']]);
    await wizard.onPickSlot(11, `${later}T10:00`);
    await h.settle();
    expect(wizard.step).toBe(4);
    await wizard.onPickSlot(11, `${latest}T10:00`);
    await h.settle();
    expect(wizard.step).toBe(5);
    h.release();
  });

  it('time taken in the meantime (409): back to the reloaded times, with the reason', async () => {
    const h = await startPetshop(`/store/schedule/new?aga=${DAY}&ana=5&anb=7&anc=21&and=1&ane=${DAY}T09:00&anf=11`, { session: sessionOf() });
    const wizard = h.scope.dialog as ScheduleNewScope;
    const frees = server.free.mock.calls.length;
    server.create.mockRejectedValue(new ApiError(409, { code: 'conflict', message: 'Conflito: Davi já tem atendimento das 09:00 às 10:00.' }));
    await wizard.onConfirm();
    await h.settle();
    expect(wizard.step).toBe(4);
    expect(wizard.error).toContain('Conflito');
    expect(wizard.start).toBeUndefined();
    expect(server.free.mock.calls.length).toBeGreaterThan(frees);
    expect(h.history.token).toBe(`/store/schedule/new?aga=${DAY}&ana=4&anb=7&anc=21&and=1`);
    h.release();
  });

  it('whoever does not book is sent back to the schedule', async () => {
    const h = await startPetshop(`/store/schedule/new?aga=${DAY}`, { session: sessionOf('groomer') });
    expect(h.history.token).toBe(`/store/schedule?aga=${DAY}`);
    expect(h.scope.dialog).toBeUndefined();
    h.release();
  });

  it('cancelling does not notify the schedule', async () => {
    const h = await startPetshop(`/store/schedule?aga=${DAY}`, { session: sessionOf() });
    const loads = server.list.mock.calls.length;
    await scheduleOf(h).onNew();
    await h.settle();
    await (h.scope.dialog as ScheduleNewScope).onClose();
    await h.settle();
    expect(h.history.token).toBe(`/store/schedule?aga=${DAY}`);
    expect(server.list.mock.calls.length).toBe(loads);
    h.release();
  });
});
