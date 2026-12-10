/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Os controles da demonstração (`/_demo`), na seção API das Configurações. Unidades e usuários já são ações de
 * `petshop-api` (`UnitGet`, `UnitUpdate`, `UserQuery`...); este arquivo some quando o assunto `demo` for convertido.
 */
import type { DemoConfig, DemoRestored, DemoState } from 'petshop-contract';
import { HttpClient } from '../../../../infra/index';

export type { DemoConfig, DemoState };

/** Acesso aos controles da demonstração. */
export class SettingsApi {
  /** A instância usada pelos presenters (os testes a espionam). */
  static readonly INSTANCE = new SettingsApi();

  readonly #http = HttpClient.INSTANCE;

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
  async restore(): Promise<DemoRestored> {
    return this.#http.request('POST', '/_demo/restaurar');
  }
}
