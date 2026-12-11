/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * A API do pet shop EM PROCESSO para os testes de tutores e pets (lote A): o roteador do núcleo
 * sobre a `petshop-backend-memory` atende o `fetch` do `HttpClient`, com a base gerada (dados de verdade, as mesmas
 * regras de 404/409/422) e sem latência. O armazenamento da sessão tem dublê em `globalThis` (O§8).
 */
import { createMemoryApi, MemoryJournal, type PetshopApi } from 'petshop-backend-memory';
import { DEMO_PASSWORD, type Session } from 'petshop-frontend-presentation/domain';
import { HttpClient } from 'petshop-frontend-presentation/infra';
import { vi } from 'vitest';
import { settle } from 'wdc-cube-test';
import { startPetshop, type Harness } from './harness';

/** Data-âncora da base de teste. */
export const TODAY = '2026-12-04';

const BASE = 'http://petshop.test/api';

/** Armazenamento em memória (o `sessionStorage` que o Node não tem). */
class MemoryStorage {
  readonly #items = new Map<string, string>();
  get length(): number {
    return this.#items.size;
  }
  clear(): void {
    this.#items.clear();
  }
  getItem(key: string): string | null {
    return this.#items.get(key) ?? null;
  }
  key(index: number): string | null {
    return [...this.#items.keys()][index] ?? null;
  }
  removeItem(key: string): void {
    this.#items.delete(key);
  }
  setItem(key: string, value: string): void {
    this.#items.set(key, String(value));
  }
}

/** A API em processo, com a contagem das chamadas por caminho (sem a consulta). */
export interface InProcessApi {
  readonly api: PetshopApi;
  /** Chamadas feitas: `GET /customers`, `PUT /pets/12`... */
  readonly calls: string[];
  /** Quantas chamadas com este começo (`GET /customers?`, `GET /customers/7/pets`). */
  count(prefix: string): number;
  /** Login de verdade na API; devolve a sessão (com o token já guardado no cliente). */
  signIn(login?: string): Promise<Session>;
}

let shared: PetshopApi | undefined;
/** Pedidos em curso na API em processo. */
let inflight = 0;

/**
 * Liga o `fetch` à API em processo. Com `fresh`, uma base nova (para testes que alteram dados);
 * sem ele, a base da suíte, gerada uma vez.
 */
export function useInProcessApi(fresh = false): InProcessApi {
  const options = { today: () => TODAY, now: () => `${TODAY}T11:30`, config: { latencyMin: 0, latencyMax: 0, failRate: 0 } };
  const api = fresh || !shared ? createMemoryApi({ journal: new MemoryJournal(), ...options }) : shared;
  if (!fresh) shared = api;
  const calls: string[] = [];
  vi.stubGlobal('sessionStorage', new MemoryStorage());
  vi.stubGlobal('localStorage', new MemoryStorage());
  vi.stubGlobal('fetch', async (input: string | URL | Request, init?: RequestInit) => {
    const request = input instanceof Request ? input : new Request(String(input), init);
    const url = new URL(request.url);
    calls.push(`${request.method} ${url.pathname.replace(/^\/api/, '')}${url.search ? '?' : ''}`);
    inflight++;
    try {
      return await api.handle(request);
    } finally {
      inflight--;
    }
  });
  HttpClient.INSTANCE.baseUrl = BASE;
  return {
    api,
    calls,
    count: (prefix) => calls.filter((call) => call.startsWith(prefix)).length,
    async signIn(login = 'ana') {
      const response = await api.handle(
        new Request(`${BASE}/session`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ login, password: DEMO_PASSWORD }),
        }),
      );
      const session = (await response.json()) as Session;
      HttpClient.INSTANCE.token = session.token;
      return session;
    },
  };
}

/** Parte o pet shop no endereço, com a API em processo e o usuário dado já entrado. */
export async function startWithApi(location: string, server: InProcessApi, login = 'ana'): Promise<Harness> {
  const session = await server.signIn(login);
  const h = await startPetshop(location, { session });
  await drain(h);
  return h;
}

/**
 * Drena as atualizações até a condição valer: as respostas da API em processo chegam em algumas
 * voltas do laço de eventos (nada de `sleep`: cada volta é um `settle`). Falha se não acontecer.
 */
export async function settleUntil(h: Harness, condition: () => boolean, rounds = 60): Promise<void> {
  for (let round = 0; round < rounds; round++) {
    await h.settle();
    if (condition()) {
      await h.settle();
      return;
    }
  }
  throw new Error('A condição não aconteceu depois de várias voltas.');
}

/**
 * Drena até a rede em processo sossegar (nenhum pedido em curso por duas voltas seguidas): as
 * respostas chegam e entram na vez delas.
 */
export async function drain(h: Harness, rounds = 400): Promise<void> {
  let quiet = 0;
  for (let round = 0; round < rounds && quiet < 3; round++) {
    await h.settle();
    quiet = inflight === 0 ? quiet + 1 : 0;
  }
  await settle();
}

/** Um CPF válido a partir de 9 dígitos. */
export function cpfFrom(base: string): string {
  const digits = base.split('').map(Number);
  const dv = (list: number[]) => {
    const sum = list.reduce((acc, d, i) => acc + d * (list.length + 1 - i), 0);
    const rest = (sum * 10) % 11;
    return rest === 10 ? 0 : rest;
  };
  const d1 = dv(digits);
  const d2 = dv([...digits, d1]);
  return `${base}${d1}${d2}`;
}
