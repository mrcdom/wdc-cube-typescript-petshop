/*
 * The signed file addresses: `GET /files/:id` is public (an `<img>` does not carry the token), so it serves only the
 * addresses the server handed out — `files/<id>?exp=<epoch seconds>&sig=<base64url HMAC-SHA256(secret, "<id>.<exp>")>`,
 * valid for an hour (`exp` rounded up to 10 minutes). Missing, tampered with or expired: 403 `files.forbidden`. The
 * responses that reach a file carry its address (uploads, pet photos, note attachments, the pedigree).
 */
import { createHmac } from 'node:crypto';
import type { MedicalNoteRow, PedigreeNode, PetRow, UploadedFile } from 'petshop-shared-api';
import { describe, expect, it } from 'vitest';
import { Client, newStore, signedIn, testApi } from '../support/helpers';

const SECRET = 'the-files-test-server-secret';
const SIGNED = /^files\/(\d+)\?exp=(\d+)&sig=([A-Za-z0-9_-]{43})$/;

/** A client with the test secret and a clock the test moves (ms). */
async function setup() {
  const clock = { now: Date.UTC(2026, 11, 4, 14, 3, 0) };
  const api = testApi(newStore(), { secret: SECRET, clock: () => clock.now });
  const client = await signedIn(api);
  return { clock, client, anonymous: new Client(api) };
}

/** Uploads a text file; returns the record with its address. */
async function upload(client: Client, text = 'exam'): Promise<UploadedFile> {
  const form = new FormData();
  form.append('file', new File([text], 'exam.txt', { type: 'text/plain' }));
  const files = await client.json<UploadedFile[]>('POST', '/files', form, 201);
  return files[0]!;
}

/** The parts of a signed address. */
function partsOf(url: string): { id: number; exp: number; sig: string } {
  const match = SIGNED.exec(url);
  if (!match) throw new Error(`not a signed file address: ${url}`);
  return { id: Number(match[1]), exp: Number(match[2]), sig: match[3]! };
}

const PNG = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 1, 2, 3]);

describe('signed file addresses', () => {
  it('the upload answers with the signed address; it opens without a token', async () => {
    const { client, anonymous } = await setup();
    const file = await upload(client);
    const { id, exp, sig } = partsOf(file.url);
    expect(id).toBe(file.id);
    // an hour at least, rounded up to 10 minutes
    const now = Date.UTC(2026, 11, 4, 14, 3, 0) / 1000;
    expect(exp % 600).toBe(0);
    expect(exp - now).toBeGreaterThanOrEqual(3600);
    expect(exp - now).toBeLessThan(3600 + 600);
    // the documented format: anyone holding the secret computes the same signature
    expect(sig).toBe(createHmac('sha256', SECRET).update(`${id}.${exp}`).digest('base64url'));
    const response = await anonymous.call('GET', `/${file.url}`);
    expect(response.status).toBe(200);
    expect(await response.text()).toBe('exam');
  });

  it('the same file has the same address within the window', async () => {
    const { client, clock } = await setup();
    const file = await upload(client);
    const pet = await client.json<PetRow>('GET', '/pets/5');
    expect(pet.photos).toEqual([]);
    clock.now += 2 * 60 * 1000;
    const form = new FormData();
    form.append('file', new File([PNG], 'photo.png', { type: 'image/png' }));
    const { pet: withPhoto } = await client.json<{ pet: PetRow }>('POST', '/pets/5/photos', form, 201);
    clock.now += 60 * 1000;
    expect((await client.json<PetRow>('GET', '/pets/5')).photoUrl).toBe(withPhoto.photoUrl);
    expect(file.url).toMatch(SIGNED);
  });

  it('tampered id, exp or sig, or no signature at all: 403 files.forbidden', async () => {
    const { client, anonymous } = await setup();
    const other = await upload(client, 'other');
    const file = await upload(client);
    const { id, exp, sig } = partsOf(file.url);
    const flipped = `${sig.slice(0, -1)}${sig.endsWith('A') ? 'B' : 'A'}`;
    for (const path of [
      `/files/${other.id}?exp=${exp}&sig=${sig}`,
      `/files/${id}?exp=${exp + 600}&sig=${sig}`,
      `/files/${id}?exp=${exp}&sig=${flipped}`,
      `/files/${id}?exp=${exp}`,
      `/files/${id}?sig=${sig}`,
      `/files/${id}`,
    ]) {
      const response = await anonymous.call('GET', path);
      expect(response.status, path).toBe(403);
      expect(await response.json()).toMatchObject({ code: 'forbidden', reason: 'files.forbidden' });
    }
    // the token does not open an unsigned address either
    expect((await client.call('GET', `/files/${id}`)).status).toBe(403);
  });

  it('expired: 403; a new address from the API opens again', async () => {
    const { client, anonymous, clock } = await setup();
    const file = await upload(client);
    const { exp } = partsOf(file.url);
    clock.now = exp * 1000;
    expect((await anonymous.call('GET', `/${file.url}`)).status).toBe(200);
    clock.now = (exp + 1) * 1000;
    const expired = await anonymous.call('GET', `/${file.url}`);
    expect(expired.status).toBe(403);
    expect(await expired.json()).toMatchObject({ reason: 'files.forbidden' });
  });

  it('a signed address of a file that does not exist: 404 files.not_found', async () => {
    const { anonymous } = await setup();
    const exp = Date.UTC(2026, 11, 4, 16, 0, 0) / 1000;
    const sig = createHmac('sha256', SECRET).update(`999999.${exp}`).digest('base64url');
    const response = await anonymous.call('GET', `/files/999999?exp=${exp}&sig=${sig}`);
    expect(response.status).toBe(404);
    expect(await response.json()).toMatchObject({ reason: 'files.not_found' });
  });

  it('another server secret does not open the address', async () => {
    const store = newStore();
    const client = await signedIn(testApi(store, { secret: SECRET }));
    const file = await upload(client);
    const elsewhere = new Client(testApi(store, { secret: 'another-server-secret-0123' }));
    expect((await elsewhere.call('GET', `/${file.url}`)).status).toBe(403);
  });

  it('pet photos, note attachments and the pedigree carry signed addresses', async () => {
    const { client, anonymous } = await setup();
    const form = new FormData();
    form.append('file', new File([PNG], 'photo.png', { type: 'image/png' }));
    const created = await client.json<{ files: UploadedFile[]; pet: PetRow }>('POST', '/pets/5/photos', form, 201);
    const photo = created.files[0]!;
    expect(created.pet.photos).toEqual([{ id: photo.id, url: photo.url }]);
    expect(created.pet.photoUrl).toBe(photo.url);
    expect(partsOf(photo.url).id).toBe(photo.id);
    expect((await anonymous.call('GET', `/${created.pet.photoUrl}`)).status).toBe(200);

    const pet = await client.json<PetRow>('GET', '/pets/5');
    expect(pet.photos).toEqual([{ id: photo.id, url: photo.url }]);
    const listed = await client.json<{ items: PetRow[] }>('GET', `/pets?q=${encodeURIComponent(pet.name)}`);
    expect(listed.items.find((row) => row.id === 5)?.photoUrl).toBe(photo.url);
    const pedigree = await client.json<PedigreeNode>('GET', '/pets/5/pedigree');
    expect(pedigree.photoUrl).toBe(photo.url);

    const attachment = await upload(client);
    const note = await client.json<MedicalNoteRow>('POST', '/pets/5/medical-notes', { html: '<p>exam</p>', attachmentIds: [attachment.id] }, 201);
    expect(note.attachments).toEqual([{ id: attachment.id, url: attachment.url }]);
    const notes = await client.json<MedicalNoteRow[]>('GET', '/pets/5/medical-notes');
    const listedNote = notes.find((row) => row.id === note.id)!;
    expect(listedNote.attachments).toEqual([{ id: attachment.id, url: attachment.url }]);
    expect(await (await anonymous.call('GET', `/${listedNote.attachments[0]!.url}`)).text()).toBe('exam');
  });

  it('a pet without an uploaded photo keeps the public generated portrait', async () => {
    const { client } = await setup();
    const pet = await client.json<PetRow>('GET', '/pets/6');
    if (pet.mainPhotoId === null) expect(pet.photoUrl).toBe('img/pet/6.svg');
    else expect(pet.photoUrl).toMatch(SIGNED);
  });
});
