/*
 * The address sealed per session: the root installs the history codec with the key the server issued at sign-in
 * (`UserSession.addressKey`, kept in `sessionStorage`). An address sealed with that key opens normally (F5, Back,
 * links); a tampered envelope or one sealed with another key opens the place in its default state; an address
 * without an envelope (an old bookmark) opens as before; signing out removes the codec.
 */
import { SignInScope } from 'petshop-frontend-presentation/account';
import { HttpClient } from 'petshop-frontend-presentation/infra';
import { RestrictedScope } from 'petshop-frontend-presentation/restricted';
import { ScheduleScope } from 'petshop-frontend-presentation/schedule';
import { SessionCreate, SessionDelete } from 'petshop-shared-api';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createHistoryCodec } from 'wdc-cube/codec';
import { mockAction, screenOf, sessionOf, startPetshop, TEST_ADDRESS_KEY, type Harness } from './harness';
import { DAY, serve, TODAY, visit } from './schedule.fixture';

/** In-memory `sessionStorage`: where the token and the address key survive an F5. */
class MemoryStorage {
  readonly #data = new Map<string, string>();
  getItem(key: string): string | null {
    return this.#data.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.#data.set(key, String(value));
  }
  removeItem(key: string): void {
    this.#data.delete(key);
  }
}

/** The key of another session (another sign-in, another person). */
const OTHER_KEY = 'ICEiIyQlJicoKSorLC0uLzAxMjM0NTY3ODk6Ozw9Pj8';

const scheduleOf = (h: Harness) => screenOf(h) as ScheduleScope;
const PLAIN = `/store/schedule?aga=${DAY}&agb=week`;

/** The address as it would travel sealed with `key`. */
function sealed(key: string, path: string, query: string): string {
  return `${path}?_e=${createHistoryCodec(key).encode(query)!}`;
}

beforeEach(() => {
  vi.stubGlobal('sessionStorage', new MemoryStorage());
  serve([visit(1, `${DAY}T09:00`, `${DAY}T10:00`, 11)]);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('address sealed per session', () => {
  it('the state travels sealed in `_e`; the application still reads it plain', async () => {
    const h = await startPetshop(PLAIN, { session: sessionOf() });
    expect(h.history.codec).toBeDefined();
    expect(h.history.token).toBe(PLAIN);
    expect(h.history.encodedToken).toMatch(/^\/store\/schedule\?_e=[A-Za-z0-9_-]+$/);
    expect(h.history.encodedToken).not.toContain(DAY);
    h.release();
  });

  it('F5: the sealed address reopens the same screen', async () => {
    const first = await startPetshop(PLAIN, { session: sessionOf() });
    const address = first.history.encodedToken;
    first.release();

    const h = await startPetshop(address, { session: sessionOf() });
    const scope = scheduleOf(h);
    expect(scope).toBeInstanceOf(ScheduleScope);
    expect(scope.date).toBe(DAY);
    expect(scope.view).toBe('week');
    expect(h.history.token).toBe(PLAIN);
    h.release();
  });

  it('a tampered envelope opens the place in its default state, without an error', async () => {
    const address = sealed(TEST_ADDRESS_KEY, '/store/schedule', `aga=${DAY}&agb=week`);
    // one character of the payload changed
    const last = address.at(-1) === 'A' ? 'B' : 'A';
    const h = await startPetshop(`${address.slice(0, -1)}${last}`, { session: sessionOf() });
    const scope = scheduleOf(h);
    expect(scope).toBeInstanceOf(ScheduleScope);
    expect(scope.date).toBeUndefined();
    expect(scope.shownDate).toBe(TODAY);
    expect(scope.view).toBe('day');
    expect(h.takeErrors()).toEqual([]);
    h.release();
  });

  it("another session's envelope opens the place in its default state", async () => {
    const h = await startPetshop(sealed(OTHER_KEY, '/store/schedule', `aga=${DAY}&agb=week`), { session: sessionOf() });
    const scope = scheduleOf(h);
    expect(scope.date).toBeUndefined();
    expect(scope.shownDate).toBe(TODAY);
    expect(scope.view).toBe('day');
    h.release();
  });

  it('an address without an envelope (an old bookmark) still opens, and is sealed from then on', async () => {
    const h = await startPetshop(PLAIN, { session: sessionOf() });
    expect(scheduleOf(h).date).toBe(DAY);
    expect(scheduleOf(h).view).toBe('week');
    expect(h.history.encodedToken).toContain('?_e=');
    h.release();
  });

  it('signing out forgets the key and removes the codec: sign-in travels plain', async () => {
    const h = await startPetshop(PLAIN, { session: sessionOf() });
    expect(HttpClient.INSTANCE.addressKey).toBe(TEST_ADDRESS_KEY);
    mockAction(SessionDelete, () => ({}));
    await (h.scope.body as RestrictedScope).onSignOut();
    await h.settle();
    expect(h.scope.body).toBeInstanceOf(SignInScope);
    expect(h.history.codec).toBeUndefined();
    expect(HttpClient.INSTANCE.addressKey).toBeUndefined();
    expect(h.history.encodedToken).toBe('/account/sign-in');
    // the screen being left was never published plain
    expect(h.history.encodedTokens.filter((token) => token.includes(DAY))).toEqual([]);
    h.release();
  });

  it("signing in again with the previous session's address: the place opens in its default state", async () => {
    // the address sealed by a session that already ended (its key gone with the sign-out)
    const h = await startPetshop(sealed(OTHER_KEY, '/store/schedule', `aga=${DAY}&agb=week`));
    const signIn = h.scope.body as SignInScope;
    expect(signIn).toBeInstanceOf(SignInScope);
    expect(h.history.codec).toBeUndefined();
    expect(signIn.next?.startsWith('/store/schedule?_e=')).toBe(true);

    mockAction(SessionCreate, () => ({ session: sessionOf() }));
    signIn.onSyncLogin('ana');
    signIn.onSyncPassword('petshop');
    await signIn.onSignIn();
    await h.settle();

    expect(h.history.codec).toBeDefined();
    expect(HttpClient.INSTANCE.addressKey).toBe(TEST_ADDRESS_KEY);
    const scope = scheduleOf(h);
    expect(scope).toBeInstanceOf(ScheduleScope);
    expect(scope.date).toBeUndefined();
    expect(scope.shownDate).toBe(TODAY);
    expect(scope.view).toBe('day');
    expect(h.history.token).toBe('/store/schedule');
    h.release();
  });

  it('signing in seals the destination the guard kept', async () => {
    const h = await startPetshop(PLAIN);
    const signIn = h.scope.body as SignInScope;
    mockAction(SessionCreate, () => ({ session: sessionOf() }));
    signIn.onSyncLogin('ana');
    signIn.onSyncPassword('petshop');
    await signIn.onSignIn();
    await h.settle();

    expect(scheduleOf(h).date).toBe(DAY);
    expect(h.history.token).toBe(PLAIN);
    expect(h.history.encodedToken).toMatch(/^\/store\/schedule\?_e=/);
    h.release();
  });
});
