/*
 * The router on Node (session), with native Request/Response and the in-memory journal.
 */
import { DEMO_PASSWORD, type UserSession } from 'petshop-shared-api';
import { describe, expect, it } from 'vitest';
import { Client, newStore, signedIn, testApi } from '../support/helpers';

describe('session', () => {
  it('signs in, knows who it is and signs out', async () => {
    const client = new Client(testApi());
    const response = await client.call('POST', '/session', { login: ' Ana ', password: DEMO_PASSWORD });
    expect(response.status).toBe(200);
    const session = (await response.json()) as UserSession;
    expect(session.user).toMatchObject({ login: 'ana', profile: 'manager', initials: 'AR', unitIds: [1, 2, 3, 4] });
    expect(session.units.map((unit) => unit.state)).toEqual(['SP', 'SP', 'PR', 'MG']);
    client.token = session.token;
    expect((await client.json<UserSession>('GET', '/session')).user.login).toBe('ana');
    expect((await client.call('DELETE', '/session')).status).toBe(204);
  });

  it('wrong credentials, malformed request and invalid token', async () => {
    const client = new Client(testApi());
    const wrong = await client.call('POST', '/session', { login: 'ana', password: 'x' });
    expect(wrong.status).toBe(401);
    expect(await wrong.json()).toEqual({ code: 'credentials', message: 'Usuário ou senha inválidos.', reason: 'session.credentials_invalid' });
    expect((await client.call('POST', '/session', { login: 'ana' })).status).toBe(422);
    client.token = 'demo.99.abc';
    expect((await client.call('GET', '/session')).status).toBe(401);
    client.token = undefined;
    expect((await client.call('GET', '/customers')).status).toBe(401);
  });

  it('the 24 users sign in with the demo password; a changed password takes effect', async () => {
    const client = await signedIn();
    const users = await client.json<{ login: string }[]>('GET', '/users');
    expect(users).toHaveLength(24);
    for (const { login } of users) expect((await new Client(client.api).call('POST', '/session', { login, password: DEMO_PASSWORD })).status).toBe(200);
    const bruno = await signedIn(client.api, 'bruno');
    await bruno.json('PUT', '/users/2', { password: 'new-password' });
    expect((await new Client(client.api).call('POST', '/session', { login: 'bruno', password: DEMO_PASSWORD })).status).toBe(401);
    expect((await new Client(client.api).call('POST', '/session', { login: 'bruno', password: 'new-password' })).status).toBe(200);
  });

  it('the address key: issued at sign-in, the same whenever the session is read again, another on each sign-in', async () => {
    const api = testApi();
    const client = new Client(api);
    const first = await client.json<UserSession>('POST', '/session', { login: 'ana', password: DEMO_PASSWORD });
    // 32 bytes in base64url: what the history codec takes
    expect(first.addressKey).toMatch(/^[A-Za-z0-9_-]{43}$/);
    client.token = first.token;
    expect((await client.json<UserSession>('GET', '/session')).addressKey).toBe(first.addressKey);
    const second = await new Client(api).json<UserSession>('POST', '/session', { login: 'ana', password: DEMO_PASSWORD });
    expect(second.token).not.toBe(first.token);
    expect(second.addressKey).not.toBe(first.addressKey);
  });

  it('the address key survives a restart when the secret is configured, and not otherwise', async () => {
    const store = newStore();
    const secret = 'a-test-secret-of-the-server-0123456789';
    const before = new Client(testApi(store, { secret }));
    const session = await before.json<UserSession>('POST', '/session', { login: 'ana', password: DEMO_PASSWORD });
    const after = new Client(testApi(store, { secret }));
    after.token = session.token;
    expect((await after.json<UserSession>('GET', '/session')).addressKey).toBe(session.addressKey);
    const other = new Client(testApi(store));
    other.token = session.token;
    expect((await other.json<UserSession>('GET', '/session')).addressKey).not.toBe(session.addressKey);
  });

  it('password recovery accepts any given login', async () => {
    const client = new Client(testApi());
    expect((await client.call('POST', '/session/recover', { login: 'nobody' })).status).toBe(204);
    expect((await client.call('POST', '/session/recover', {})).status).toBe(422);
  });
});
