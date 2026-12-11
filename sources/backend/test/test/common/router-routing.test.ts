/*
 * The router on Node (routing), with native Request/Response and the in-memory journal.
 */
import { describe, expect, it } from 'vitest';
import { signedIn, testApi } from '../support/helpers';

describe('routing', () => {
  it('no route: 404; wrong method: 405; both in the contract format', async () => {
    const client = await signedIn();
    const response = await client.call('GET', '/nothing');
    expect(response.status).toBe(404);
    expect(((await response.json()) as { code: string }).code).toBe('not_found');
    expect((await client.call('DELETE', '/units')).status).toBe(405);
  });

  it('profile without access: 403', async () => {
    const davi = await signedIn(testApi(), 'davi');
    expect((await davi.call('POST', '/products', { name: 'x' })).status).toBe(403);
  });
});
