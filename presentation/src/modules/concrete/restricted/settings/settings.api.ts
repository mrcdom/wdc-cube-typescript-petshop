/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Recursos das Configurações: unidades, usuários e os controles da demonstração (`/_demo`).
 */
import type { Profile, Unit, User } from '../../../../domain/index';
import { HttpClient } from '../../../../infra/index';

/** Configuração da API da demonstração. */
export interface DemoConfig {
  /** Latência mínima, em ms. */
  latencyMin: number;
  /** Latência máxima, em ms. */
  latencyMax: number;
  /** Taxa de falha simulada (0 a 1). */
  failRate: number;
  /** Data-âncora da base gerada. */
  anchor: string;
}

/** Estado da base da demonstração. */
export interface DemoState {
  anchor: string;
  seedMs: number;
  /** Registros por coleção. */
  counts: Record<string, number>;
  /** Alterações guardadas no diário (IndexedDB) e o tamanho dos arquivos enviados. */
  journal: { changes: number; blobBytes: number };
}

/** O que se grava de um usuário. */
export interface UserDraft {
  name: string;
  login?: string;
  profile: Profile;
  unitIds: number[];
  password?: string;
}

/** Acesso aos recursos das Configurações. */
export class SettingsApi {
  /** A instância usada pelos presenters (os testes a espionam). */
  static readonly INSTANCE = new SettingsApi();

  readonly #http = HttpClient.INSTANCE;

  async unit(id: number): Promise<Unit> {
    return this.#http.request<Unit>('GET', `/unidades/${id}`);
  }

  async saveUnit(id: number, changes: Partial<Pick<Unit, 'name' | 'monthlyGoal' | 'hours' | 'holidays'>>): Promise<Unit> {
    return this.#http.request<Unit>('PUT', `/unidades/${id}`, changes);
  }

  async users(): Promise<User[]> {
    return this.#http.request<User[]>('GET', '/usuarios');
  }

  async user(id: number): Promise<User> {
    return this.#http.request<User>('GET', `/usuarios/${id}`);
  }

  async saveUser(id: number | undefined, draft: UserDraft): Promise<User> {
    return id === undefined ? this.#http.request<User>('POST', '/usuarios', draft) : this.#http.request<User>('PUT', `/usuarios/${id}`, draft);
  }

  async removeUser(id: number): Promise<void> {
    await this.#http.request<void>('DELETE', `/usuarios/${id}`);
  }

  async demoConfig(): Promise<DemoConfig> {
    return this.#http.request<DemoConfig>('GET', '/_demo/config');
  }

  async saveDemoConfig(config: Pick<DemoConfig, 'latencyMin' | 'latencyMax' | 'failRate'>): Promise<DemoConfig> {
    return this.#http.request<DemoConfig>('PUT', '/_demo/config', config);
  }

  async demoState(): Promise<DemoState> {
    return this.#http.request<DemoState>('GET', '/_demo/estado');
  }

  /** Apaga o diário: a base volta à gerada pela semente. */
  async restore(): Promise<{ anchor: string; seedMs: number; counts: Record<string, number> }> {
    return this.#http.request('POST', '/_demo/restaurar');
  }
}
