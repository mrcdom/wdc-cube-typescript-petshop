/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Partida do pet shop num teste sem DOM: o endereço colado, o servidor substituído no método do
 * `*.api.ts` e a falha de qualquer ação (relatada por `unexpected`) virando falha do teste.
 */
import type { Profile, Session } from 'petshop-presentation/domain';
import { SessionApi } from 'petshop-presentation/infra';
import { RootKeys, RootPresenter, type RootScope } from 'petshop-presentation/root';
import { vi } from 'vitest';
import type { Scope } from 'wdc-cube';
import { settle, TestHistoryManager, UndoProbe } from 'wdc-cube-test';

/** Uma sessão de teste com o perfil dado, em duas unidades (1 São Paulo, 2 Campinas). */
export function sessionOf(profile: Profile = 'gerente'): Session {
  return {
    token: `teste.${profile}`,
    user: { id: 1, name: 'Ana Ribeiro', login: 'ana', profile, initials: 'AR', hue: 200, unitIds: [1, 2] },
    units: [
      { id: 1, name: 'São Paulo', city: 'São Paulo', state: 'SP' },
      { id: 2, name: 'Campinas', city: 'Campinas', state: 'SP' },
    ],
  };
}

/** Erro relatado pela apresentação. */
export type UnexpectedError = { message: string; error: unknown };

/** O aplicativo em teste. */
export type Harness = {
  readonly app: RootPresenter;
  readonly scope: RootScope;
  readonly history: TestHistoryManager;
  /** Drena as atualizações e falha se a apresentação relatou erro (uma ação engole o que lança). */
  settle: () => Promise<void>;
  /** Devolve os erros relatados até aqui e os esquece. */
  takeErrors: () => UnexpectedError[];
  release: () => void;
};

/** Opções da partida. */
export type StartOptions = {
  /** A sessão que a API devolve na volta ao aplicativo (sem ela, ninguém entrou). */
  session?: Session;
};

/**
 * Parte o pet shop em `location`, como um navegador chegando nesse endereço (link colado, F5).
 * Cada flip é ensaiado antes pelo UndoProbe: falhado no commit e desfeito; o que não voltar falha o
 * teste onde o flip foi pedido.
 */
export async function startPetshop(location = '', options: StartOptions = {}): Promise<Harness> {
  vi.spyOn(SessionApi.INSTANCE, 'current').mockResolvedValue(options.session);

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
      throw new Error(`A apresentação relatou um erro: ${first!.message}`, { cause: first!.error });
    }
  };

  // kickStart, e não initialize(): o teste precisa esperar a partida.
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

/** O scope no corpo da casca (a tela da seção), ou o do corpo da raiz quando não há casca. */
export function screenOf(h: Harness): Scope | undefined {
  const body = h.scope.body as (Scope & { body?: Scope }) | undefined;
  return body && 'menu' in body ? body.body : body;
}

/** Segura cada chamada a um método assíncrono até o teste liberar (o "enquanto isso" das respostas). */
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
