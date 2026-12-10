/*
 * O roteador no Node (latência e falhas simuladas), com Request/Response nativos e o diário em memória.
 */
import { describe, expect, it, vi } from 'vitest';
import { newStore, signedIn, testApi } from '../support/helpers';

describe('latência e falhas simuladas', () => {
  it('espera entre o mínimo e o máximo; imagens e _demo não esperam; falha 100% dá 500', async () => {
    const sleep = vi.fn(async (_ms: number) => {});
    const client = await signedIn(testApi(newStore(), { sleep }));
    await client.json('PUT', '/_demo/config', { latencyMin: 100, latencyMax: 300 });
    sleep.mockClear();
    await client.json('GET', '/unidades');
    expect(sleep).toHaveBeenCalledTimes(1);
    expect(sleep.mock.calls[0]![0]).toBeGreaterThanOrEqual(100);
    expect(sleep.mock.calls[0]![0]).toBeLessThanOrEqual(300);
    sleep.mockClear();
    expect((await client.call('GET', '/img/pet/1.svg')).status).toBe(200);
    expect(sleep).not.toHaveBeenCalled();
    expect((await client.call('PUT', '/_demo/config', { latencyMax: 50 })).status).toBe(400);

    await client.json('PUT', '/_demo/config', { latencyMin: 0, latencyMax: 0, failRate: 1 });
    const failed = await client.call('GET', '/unidades');
    expect(failed.status).toBe(500);
    expect(((await failed.json()) as { code: string }).code).toBe('falha_simulada');
    expect((await client.json<{ failRate: number }>('GET', '/_demo/config')).failRate).toBe(1);
  });
});
