/*
 * The router on Node (persistence (journal)), with native Request/Response and the in-memory journal.
 */
import { describe, expect, it } from 'vitest';
import { Client, newStore, signedIn, testApi } from '../support/helpers';

describe('persistence (journal)', () => {
  // three instances with the whole seed: the generous timeout of each backend's project applies (vitest.projects.ts)
  it('a change survives another instance (F5 / worker restarted); restore clears it', async () => {
    const store = newStore();
    const client = await signedIn(testApi(store));
    const created = await client.json<{ id: number }>(
      'POST',
      '/customers',
      { name: 'New Customer', cpf: '529.982.247-25', phones: ['(11) 98888-7777'], unitId: 1 },
      201,
    );
    expect(created.id).toBe(2401);
    await client.json('PUT', '/pets/1', { name: 'Renamed' });

    const again = await signedIn(testApi(store));
    expect((await again.json<{ name: string }>('GET', '/customers/2401')).name).toBe('New Customer');
    expect((await again.json<{ name: string }>('GET', '/pets/1')).name).toBe('Renamed');
    expect((await again.json<{ counts: { customers: number }; journal: { changes: number } }>('GET', '/_demo/state')).journal.changes).toBe(2);

    const restored = await again.json<{ counts: { customers: number } }>('POST', '/_demo/restore');
    expect(restored.counts.customers).toBe(2400);
    expect((await again.call('GET', '/customers/2401')).status).toBe(404);
    const third = await signedIn(testApi(store));
    expect((await third.json<{ name: string }>('GET', '/pets/1')).name).not.toBe('Renamed');
  });

  it('duplicate CPF: 409; invalid: 422', async () => {
    const client = await signedIn();
    const existing = await client.json<{ cpf: string }>('GET', '/customers/1');
    expect((await client.call('POST', '/customers', { name: 'Other', cpf: existing.cpf, phones: ['11988887777'] })).status).toBe(409);
    expect((await client.call('POST', '/customers', { name: 'Other', cpf: '111.111.111-11', phones: ['11988887777'] })).status).toBe(422);
  });

  it('an uploaded photo stays in the journal and is served (its signed address too, with the same secret)', async () => {
    const store = newStore();
    const secret = 'the-journal-test-server-secret';
    const client = await signedIn(testApi(store, { secret }));
    const form = new FormData();
    const png = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 1, 2, 3]);
    form.append('file', new File([png], 'photo.png', { type: 'image/png' }));
    const result = await client.json<{ files: { id: number; url: string }[]; pet: { photoIds: number[]; mainPhotoId: number; photoUrl: string } }>(
      'POST',
      '/pets/5/photos',
      form,
      201,
    );
    const id = result.files[0]!.id;
    expect(result.pet).toMatchObject({ photoIds: [id], mainPhotoId: id, photoUrl: result.files[0]!.url });
    expect(result.files[0]!.url).toMatch(new RegExp(`^files/${id}\\?exp=\\d+&sig=[A-Za-z0-9_-]{43}$`));
    const again = new Client(testApi(store, { secret }));
    const file = await again.call('GET', `/${result.files[0]!.url}`);
    expect(file.status).toBe(200);
    expect(file.headers.get('Content-Type')).toBe('image/png');
    expect(new Uint8Array(await file.arrayBuffer())).toEqual(png);
  });
});
