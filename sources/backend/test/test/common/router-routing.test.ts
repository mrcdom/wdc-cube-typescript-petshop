/*
 * O roteador no Node (roteamento), com Request/Response nativos e o diário em memória.
 */
import { describe, expect, it } from 'vitest';
import { signedIn, testApi } from '../support/helpers';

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
