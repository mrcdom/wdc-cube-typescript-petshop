/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Recurso `/servicos`: o catálogo de serviços e a tabela de preços por porte. A agenda e o PDV também
 * leem serviços; o vocabulário é desta área.
 */
import type { AnimalSize, Service } from '../../../../domain/index';
import { HttpClient } from '../../../../infra/index';

/** Categoria de serviço (cor na agenda). */
export interface ServiceCategory {
  id: string;
  name: string;
  color: string;
}

/** Campos de um serviço novo (ou alterado). */
export type ServiceDraft = Omit<Service, 'id'>;

/** Acesso aos serviços. */
export class ServicesApi {
  /** A instância usada pelos presenters (os testes a espionam). */
  static readonly INSTANCE = new ServicesApi();

  readonly #http = HttpClient.INSTANCE;

  /** Os serviços (todos, ou de uma categoria). */
  list(category?: string): Promise<Service[]> {
    return this.#http.request('GET', `/servicos${category ? `?categoria=${encodeURIComponent(category)}` : ''}`);
  }

  /** As categorias de serviço. */
  categories(): Promise<ServiceCategory[]> {
    return this.#http.request('GET', '/servicos/categorias');
  }

  /** Inclui um serviço. */
  create(draft: ServiceDraft): Promise<Service> {
    return this.#http.request('POST', '/servicos', draft);
  }

  /** Altera um serviço (só os campos dados). */
  update(id: number, draft: Partial<ServiceDraft>): Promise<Service> {
    return this.#http.request('PUT', `/servicos/${id}`, draft);
  }

  /** Grava a tabela de preços de vários serviços de uma vez. */
  savePrices(list: readonly { id: number; prices: Record<AnimalSize, number> }[]): Promise<Service[]> {
    return this.#http.request('PATCH', '/servicos/precos', list);
  }
}
