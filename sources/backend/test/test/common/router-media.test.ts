/*
 * The router on Node (images, reports and sanitizing), with native Request/Response and the in-memory journal.
 */
import { describe, expect, it } from 'vitest';
import { Client, signedIn, testApi } from '../support/helpers';

describe('images, reports and sanitizing', () => {
  it('generated SVGs (pet, product, avatar, banner, unit) and 404', async () => {
    const client = new Client(testApi());
    for (const path of [
      '/img/pet/1.svg',
      '/img/pet/3600.svg?v=2',
      '/img/product/42.svg',
      '/img/avatar/1.svg',
      '/img/customer/7.svg',
      '/img/banner/1.svg',
      '/img/unit/2.svg',
    ]) {
      const response = await client.call('GET', path);
      expect(response.status, path).toBe(200);
      expect(response.headers.get('Content-Type')).toContain('image/svg+xml');
      expect(await response.text()).toMatch(/^<svg [\s\S]*<\/svg>$/);
    }
    expect((await client.call('GET', '/img/pet/99999.svg')).status).toBe(404);
    expect((await client.call('GET', '/img/pet/abc.svg')).status).toBe(404);
  });

  it('the dashboard and every report answer', async () => {
    const client = await signedIn();
    const panel = await client.json<{ visits: { total: number }; occupancy: number; daily: unknown[] }>('GET', '/dashboard?unit=1');
    expect(panel.visits.total).toBeGreaterThan(10);
    expect(panel.occupancy).toBeGreaterThan(0);
    expect(panel.daily).toHaveLength(30);
    const names = await client.json<string[]>('GET', '/reports');
    expect(names.length).toBeGreaterThanOrEqual(12);
    for (const name of names) {
      const query = name === 'weight' ? '?pet=1' : '';
      expect((await client.call('GET', `/reports/${name}${query}`)).status, name).toBe(200);
    }
  });

  it('medical notes: HTML sanitized on input; only veterinarian/manager writes', async () => {
    const client = await signedIn(testApi(), 'carla');
    const note = await client.json<{ html: string }>(
      'POST',
      '/pets/1/medical-notes',
      { html: '<p onclick="x()">Ok<script>alert(1)</script><a href="javascript:x">l</a><img src=x onerror=y></p>' },
      201,
    );
    expect(note.html).toBe('<p>Ok<a>l</a><img src="x"></p>');
    const davi = await signedIn(client.api, 'davi');
    expect((await davi.call('POST', '/pets/1/medical-notes', { html: 'x' })).status).toBe(403);
  });
});
