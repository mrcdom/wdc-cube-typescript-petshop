/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `GET /pets` — página de pets, com busca (nome, tutor, raça, espécie), espécie, porte e tutor.
 *
 *   const { page } = await new PetQuery().species('cat').size(25).sort([{ field: 'name', desc: false }]).run(session);
 */
import { RestAction } from '../rest_action';
import { type Page, type PageSize, type RestOutcome, type RestReply, type RestResponse, type RestRoute, type SortTerm } from '../rest_types';
import { RestErrors } from '../rest_error';
import type { AnimalSize, PetRow } from './pet_types';
import { sortQuery } from '../customers/sort_query';

/** Página de pets. */
export class PetQuery extends RestAction<PetQuery.Outcome> {
  static override readonly route: RestRoute = { method: 'GET', path: '/pets' };

  /** Busca: todas as palavras no nome, tutor, raça ou espécie. */
  search(search: string | undefined): this {
    this.queryParams['q'] = search;
    return this;
  }

  /** Só os da espécie. */
  species(species: string | undefined): this {
    this.queryParams['species'] = species;
    return this;
  }

  /** Só os do porte (`porte`; `size` é o tamanho da página). */
  animalSize(animalSize: AnimalSize | undefined): this {
    this.queryParams['animalSize'] = animalSize;
    return this;
  }

  /** Só os do tutor. */
  customer(customer: number | undefined): this {
    this.queryParams['customer'] = customer;
    return this;
  }

  /** Página a partir de 0 (acima da última, a última). */
  page(page: number): this {
    this.queryParams['page'] = page;
    return this;
  }

  /** Linhas por página (25, 50 ou 100). */
  size(size: PageSize): this {
    this.queryParams['size'] = size;
    return this;
  }

  /** Ordenação (campos da lista); vazia, a padrão. */
  sort(terms: readonly SortTerm[]): this {
    this.queryParams['sort'] = sortQuery(terms);
    return this;
  }

  protected override decode(reply: RestReply): PetQuery.Outcome {
    return this.decoded(reply, { page: reply.body as Page<PetRow> });
  }

  override encode(outcome: PetQuery.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.page };
  }
}

export namespace PetQuery {
  export interface Outcome extends RestOutcome {
    /** A página. */
    page: Page<PetRow>;
  }

  export const Errors = {
    BadRequest: RestErrors.BadRequest,
  } as const;
}
