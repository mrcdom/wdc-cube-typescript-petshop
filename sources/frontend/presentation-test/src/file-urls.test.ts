/*
 * The file addresses on screen come from the API, signed by the server (`files/<id>?exp=…&sig=…`): the presentation
 * never builds one. Pet photos and note attachments, against the in-process API.
 */
import { PetNotesTabScope, PetPhotosTabScope, PetRecordScope } from 'petshop-frontend-presentation/pet-record';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { drain, settleUntil, startWithApi, useInProcessApi } from './customers-pets.fixture';
import { screenOf } from './harness';

const SIGNED = /\/api\/files\/(\d+)\?exp=\d+&sig=[A-Za-z0-9_-]{43}$/;

afterEach(() => {
  vi.restoreAllMocks();
});

/** Fetches an address as the `<img>` would: no token. */
async function statusOf(url: string): Promise<number> {
  return (await fetch(url)).status;
}

describe('file addresses signed by the server', () => {
  it('pet photos: the tab shows the addresses the API signed; they open, and a changed id does not', async () => {
    const server = useInProcessApi(true);
    const h = await startWithApi('/store/pets/detail?pfa=12&pfb=photos', server);
    const record = screenOf(h) as PetRecordScope;
    const photos = record.tabBody as PetPhotosTabScope;
    expect(photos).toBeInstanceOf(PetPhotosTabScope);
    const png = new Blob([Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10])], { type: 'image/png' });
    await photos.uploadPhoto(png, 'photo.png');
    await settleUntil(h, () => photos.photos.length > 0);

    const [photo] = photos.photos;
    expect(photo!.url).toMatch(SIGNED);
    expect(Number(SIGNED.exec(photo!.url)![1])).toBe(photo!.id);
    expect(record.photoUrl).toBe(photo!.url);
    expect(await statusOf(photo!.url)).toBe(200);
    expect(await statusOf(photo!.url.replace(`/files/${photo!.id}?`, `/files/${photo!.id + 1}?`))).toBe(403);
    h.release();
  });

  it('note attachments: the upload and the saved note carry signed addresses', async () => {
    const server = useInProcessApi(true);
    const h = await startWithApi('/store/pets/detail?pfa=12&pfb=medical_notes', server);
    const record = screenOf(h) as PetRecordScope;
    const notes = record.tabBody as PetNotesTabScope;
    expect(notes).toBeInstanceOf(PetNotesTabScope);
    await settleUntil(h, () => !notes.loading);
    const before = notes.notes.length;

    await notes.uploadAttachment(new Blob(['exam'], { type: 'text/plain' }), 'exam.txt');
    await settleUntil(h, () => notes.draftAttachments.length > 0);
    const [draft] = notes.draftAttachments;
    expect(draft!.url).toMatch(SIGNED);

    notes.onSyncDraft('<p>Exam attached</p>');
    await notes.onSave();
    await drain(h);
    expect(notes.notes).toHaveLength(before + 1);
    const saved = notes.notes.find((note) => note.attachments.length > 0)!;
    expect(saved.attachments).toHaveLength(1);
    expect(saved.attachments[0]!.id).toBe(draft!.id);
    expect(saved.attachments[0]!.url).toMatch(SIGNED);
    const response = await fetch(saved.attachments[0]!.url);
    expect(response.status).toBe(200);
    expect(await response.text()).toBe('exam');
    h.release();
  });
});

describe('a refused upload', () => {
  it('pet photos: resolves (the view does not handle a rejection) and shows the reason in the tab', async () => {
    const server = useInProcessApi(true);
    const h = await startWithApi('/store/pets/detail?pfa=12&pfb=photos', server);
    const photos = (screenOf(h) as PetRecordScope).tabBody as PetPhotosTabScope;
    const before = photos.photos.length;

    await expect(photos.uploadPhoto(new Blob(['not a photo'], { type: 'text/plain' }), 'notes.txt')).resolves.toBeUndefined();
    await drain(h);
    expect(photos.error).toBeTruthy();
    expect(photos.photos).toHaveLength(before);
    h.release();
  });

  it('note attachments: resolves and shows the reason next to the note', async () => {
    const server = useInProcessApi(true);
    const h = await startWithApi('/store/pets/detail?pfa=12&pfb=medical_notes', server);
    const notes = (screenOf(h) as PetRecordScope).tabBody as PetNotesTabScope;
    await settleUntil(h, () => !notes.loading);

    await expect(notes.uploadAttachment(new Blob(['<x/>'], { type: 'application/xml' }), 'data.xml')).resolves.toBeUndefined();
    await drain(h);
    expect(notes.saveError).toBeTruthy();
    expect(notes.draftAttachments).toHaveLength(0);
    h.release();
  });
});
