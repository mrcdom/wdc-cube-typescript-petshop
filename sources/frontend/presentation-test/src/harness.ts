/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Starting the pet shop in a test with no DOM: the pasted address, the server replaced (in the `run` of the
 * `petshop-shared-api` action, with `mockAction`, or in the `*.api.ts` method of the subjects not yet converted) and the failure of
 * any action (reported by `unexpected`) turning into a test failure.
 */
import { SessionGet, type OutcomeFields, type RestAction, type RestOutcome } from 'petshop-shared-api';
import type { Profile, Session } from 'petshop-frontend-presentation/domain';
import { HttpClient } from 'petshop-frontend-presentation/infra';
import { RootKeys, RootPresenter, type RootScope } from 'petshop-frontend-presentation/root';
import { vi } from 'vitest';
import type { Scope } from 'wdc-cube';
import { settle, TestHistoryManager, UndoProbe } from 'wdc-cube-test';

/**
 * The address key of the test sessions: fixed, so every test runs with the history codec on, as in the browser
 * (`history.token` stays plain; what travelled is `history.encodedToken`).
 */
export const TEST_ADDRESS_KEY = 'AAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8';

/** A test session with the given profile, in two units (1 São Paulo, 2 Campinas). */
export function sessionOf(profile: Profile = 'manager'): Session {
  return {
    token: `teste.${profile}`,
    addressKey: TEST_ADDRESS_KEY,
    user: { id: 1, name: 'Ana Ribeiro', login: 'ana', profile, initials: 'AR', hue: 200, unitIds: [1, 2] },
    units: [
      { id: 1, name: 'São Paulo', city: 'São Paulo', state: 'SP' },
      { id: 2, name: 'Campinas', city: 'Campinas', state: 'SP' },
    ],
  };
}

/** The Outcome fields of an action. */
type FieldsOf<A> = A extends RestAction<infer O> ? (O extends RestOutcome ? OutcomeFields<O> : never) : never;

/**
 * Replaces the server of an action: each request it sends (`remote`, the network: of any instance of the class) calls
 * `result` with the action, already with its fields filled in (the constructor object), and returns the Outcome with
 * the given fields (status
 * 200, time 0). To fail, `result` throws (`new ApiError(409, {...})`). Returns a `vi.fn` called with the action on
 * each execution: `expect(get).toHaveBeenCalledWith(expect.objectContaining({ id: 1 }))`.
 */
export function mockAction<A extends RestAction>(Action: { prototype: A }, result: (action: A) => FieldsOf<A> | Promise<FieldsOf<A>>) {
  const received = vi.fn<(action: A) => void>();
  vi.spyOn(Action.prototype as RestAction<RestOutcome>, 'remote').mockImplementation(async function (this: RestAction<RestOutcome>) {
    received(this as A);
    return { status: 200, elapsedMs: 0, ...(await result(this as A)) };
  });
  return received;
}

/** In-memory `sessionStorage` (the session token, in a test with no DOM). */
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

/** Error reported by the presentation. */
export type UnexpectedError = { message: string; error: unknown };

/** The application under test. */
export type Harness = {
  readonly app: RootPresenter;
  readonly scope: RootScope;
  /**
   * The address and the entries a browser keeps (`entries`, `ahead`, `navigate()`, `back()`, `forward()`), by the rule
   * of the page's history.
   */
  readonly history: TestHistoryManager;
  /** Drains the updates and fails if the presentation reported an error (an action swallows what it throws). */
  settle: () => Promise<void>;
  /** Returns the errors reported so far and forgets them. */
  takeErrors: () => UnexpectedError[];
  release: () => void;
};

/** Start options. */
export type StartOptions = {
  /** The session the API returns when coming back to the application (without it, nobody signed in). */
  session?: Session;
  /** Without a session, keep what the storage holds (the address key of a previous sign-in). */
  keepStorage?: boolean;
};

/**
 * Starts the pet shop at `location`, like a browser arriving at that address (pasted link, F5).
 * Each flip is rehearsed first by the UndoProbe: failed at commit and undone; whatever does not come back fails the
 * test where the flip was requested.
 */
export async function startPetshop(location = '', options: StartOptions = {}): Promise<Harness> {
  // the session when coming back to the application: the stored token and the response of `GET /session`
  // (and the address key next to it, as sign-in leaves them: the root installs the codec before the start)
  const { session } = options;
  if (session) {
    if (!HttpClient.INSTANCE.token) {
      if (!(globalThis as { sessionStorage?: unknown }).sessionStorage) vi.stubGlobal('sessionStorage', new MemoryStorage());
      HttpClient.INSTANCE.token = session.token;
    }
    if (!HttpClient.INSTANCE.addressKey) HttpClient.INSTANCE.addressKey = session.addressKey;
    mockAction(SessionGet, () => ({ session }));
  } else if (!options.keepStorage) {
    HttpClient.INSTANCE.token = undefined;
    HttpClient.INSTANCE.addressKey = undefined;
  }

  const history = new TestHistoryManager(location);
  const app = new RootPresenter(history);

  const errors: UnexpectedError[] = [];
  const report = app.unexpected.bind(app);
  app.unexpected = (message: string, error: unknown) => {
    errors.push({ message, error });
    report(message, error);
  };
  const takeErrors = () => errors.splice(0, errors.length);

  const settleAndCheck = async () => {
    await settle();
    if (errors.length > 0) {
      const [first] = takeErrors();
      throw new Error(`The presentation reported an error: ${first!.message}`, { cause: first!.error });
    }
  };

  // kickStart, not initialize(): the test needs to wait for the start.
  await app.kickStart(RootKeys.place);
  UndoProbe.install(app, { mode: 'throw' });
  await settleAndCheck();

  return {
    app,
    get scope() {
      return app.scope;
    },
    history,
    settle: settleAndCheck,
    takeErrors,
    release: () => app.release(),
  };
}

/** The scope in the shell's body (the section's screen), or the root body's one when there is no shell. */
export function screenOf(h: Harness): Scope | undefined {
  const body = h.scope.body as (Scope & { body?: Scope }) | undefined;
  return body && 'menu' in body ? body.body : body;
}

/** Holds each call to an async method until the test releases it (the "meanwhile" of responses). */
export function holdCalls<T extends object>(target: T, method: keyof T & string) {
  const slots = target as Record<string, unknown>;
  const original = slots[method] as (...args: unknown[]) => Promise<unknown>;
  const calls: { args: unknown[]; release: () => void }[] = [];
  slots[method] = (...args: unknown[]) => {
    let release = () => {};
    const gate = new Promise<void>((resolve) => (release = resolve));
    calls.push({ args, release });
    return gate.then(() => original.apply(target, args));
  };
  return {
    calls,
    releaseAll: () => calls.forEach((call) => call.release()),
    restore: () => {
      slots[method] = original;
    },
  };
}

/**
 * Holds the requests of an action (`remote` on the prototype: the network) until `release`: the version of `holdCalls`
 * for the actions of `petshop-shared-api` (the request continues with the action's own instance). The network, not
 * `run`: in a test with the in-process API the server runs the same action classes, and holding `run` would hold the
 * server's execution of the request too.
 */
export function holdAction<A extends RestAction>(Action: { prototype: A }) {
  const proto = Action.prototype as unknown as { remote: (this: A, ...args: unknown[]) => Promise<unknown> };
  const own = Object.prototype.hasOwnProperty.call(proto, 'remote');
  const original = proto.remote;
  const calls: { action: A; release: () => void }[] = [];
  proto.remote = function (this: A, ...args: unknown[]) {
    let release = () => {};
    const gate = new Promise<void>((resolve) => (release = resolve));
    calls.push({ action: this, release });
    return gate.then(() => original.apply(this, args));
  };
  return {
    calls,
    releaseAll: () => calls.forEach((call) => call.release()),
    restore: () => {
      if (own) proto.remote = original;
      else delete (proto as { remote?: unknown }).remote;
    },
  };
}
