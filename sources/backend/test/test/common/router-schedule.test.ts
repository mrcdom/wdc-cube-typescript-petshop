/*
 * O roteador no Node (agenda), com Request/Response nativos e o diário em memória.
 */
import { describe, expect, it } from 'vitest';
import { signedIn } from '../support/helpers';

describe('agenda', () => {
  it('agendar, conflito ao mover (409), linha do tempo e horários livres', async () => {
    const client = await signedIn();
    const day = '2026-12-10';
    const slots = await client.json<{ professionalId: number; start: string; end: string }[]>('GET', `/visits/free-slots?unit=1&date=${day}&services=26`);
    expect(slots.length).toBeGreaterThan(0);
    const slot = slots[0]!;
    const visit = await client.json<{ id: number; status: string; end: string }>(
      'POST',
      '/visits',
      { unitId: 1, petId: 1, serviceIds: [26], professionalId: slot.professionalId, start: slot.start },
      201,
    );
    expect(visit).toMatchObject({ status: 'scheduled', end: slot.end });
    const again = await client.call('POST', '/visits', { unitId: 1, petId: 2, serviceIds: [26], professionalId: slot.professionalId, start: slot.start });
    expect(again.status).toBe(409);

    const dayList = await client.json<{ id: number; professionalId: number; start: string; status: string; category: string }[]>(
      'GET',
      `/visits?unit=1&from=${day}&professional=${slot.professionalId}`,
    );
    const other = dayList.find((v) => v.id !== visit.id && v.status !== 'cancelled' && v.category !== 'boarding')!;
    const move = await client.call('PATCH', `/visits/${visit.id}`, { start: other.start });
    expect(move.status).toBe(409);
    expect(((await move.json()) as { code: string }).code).toBe('conflict');

    expect((await client.call('POST', `/visits/${visit.id}/events`, { status: 'picked_up' })).status).toBe(409);
    const confirmed = await client.json<{ status: string; events: { status: string }[] }>('POST', `/visits/${visit.id}/events`, { status: 'confirmed' }, 201);
    expect(confirmed.status).toBe('confirmed');
    expect(confirmed.events.map((e) => e.status)).toEqual(['scheduled', 'confirmed']);
  });

  it('intervalo grande demais: 400', async () => {
    const client = await signedIn();
    expect((await client.call('GET', '/visits?unit=1&from=2026-01-01&to=2026-12-01')).status).toBe(400);
  });
});
