/*
 * O roteador no Node (persistência (diário)), com Request/Response nativos e o diário em memória.
 */
import { describe, expect, it } from 'vitest';
import { Client, newStore, signedIn, testApi } from '../support/helpers';

describe('persistência (diário)', () => {
  // três instâncias com a semente inteira: com os outros arquivos em paralelo, passa do prazo padrão de 5 s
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
  }, 30_000);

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
