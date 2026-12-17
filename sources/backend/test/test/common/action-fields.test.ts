/*
 * The actions' fields on the server: each one is filled from the request through its codec, and a value that does not
 * decode fails when the implementation reads the field. The responses keep the implementation's order (the record exists, then the
 * body, then the fields), and a parameter the implementation does not read never fails.
 */
import { describe, expect, it } from 'vitest';
import { signedIn } from '../support/helpers';

describe('action fields', () => {
  it('the record before the body: a missing product with a malformed body is 404', async () => {
    const client = await signedIn();
    const response = await client.call('PUT', '/products/999999', 'x{', { headers: { 'Content-Type': 'application/json' } });
    expect(response.status).toBe(404);
    expect(((await response.json()) as { reason?: string }).reason).toBe('catalog.product_not_found');
    expect((await client.call('PUT', '/products/1', 'x{', { headers: { 'Content-Type': 'application/json' } })).status).toBe(400);
  });

  it('a parameter the report does not read does not fail; the one it reads does', async () => {
    const client = await signedIn();
    expect((await client.call('GET', '/reports/weight?pet=1&unit=x&period=bogus')).status).toBe(200);
    const read = await client.call('GET', '/reports/sales-by-unit?unit=x');
    expect(read.status).toBe(400);
    expect(await read.json()).toMatchObject({ code: 'bad_request', message: 'Parâmetro "unit" inválido.' });
  });

  it('the unit is checked before the next parameter is read', async () => {
    const client = await signedIn();
    const response = await client.call('GET', '/products?unit=999&category=x');
    expect(response.status).toBe(400);
    expect(((await response.json()) as { reason?: string }).reason).toBe('request.unit_missing');
  });
});
