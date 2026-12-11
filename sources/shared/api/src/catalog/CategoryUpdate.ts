/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `PUT /categories` — grava o modelo de categorias inteiro (a lista substitui a de antes; sem ciclos, sem tirar
 * categoria com produtos). Só gerentes. Devolve as categorias gravadas.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestProfiles, RestReply, RestResponse, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { CatalogErrors, type Category } from './catalog_types';

/** Grava o modelo de categorias. */
export class CategoryUpdate extends RestAction<CategoryUpdate.Outcome> {
  static override readonly route: RestRoute = { method: 'PUT', path: '/categories' };
  static override readonly profiles: RestProfiles = ['manager'] satisfies Profile[];

  /** O modelo inteiro (substitui o corpo). */
  categories(categories: readonly Category[]): this {
    this.body = [...categories];
    return this;
  }

  protected override decode(reply: RestReply): CategoryUpdate.Outcome {
    return this.decoded(reply, { categories: reply.body as Category[] });
  }

  override encode(outcome: CategoryUpdate.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.categories };
  }
}

export namespace CategoryUpdate {
  /** O corpo do pedido. */
  export type Fields = Category[];

  export interface Outcome extends RestOutcome {
    categories: Category[];
  }

  export const Errors = {
    Invalid: CatalogErrors.Invalid,
    CategoryIdsRepeated: CatalogErrors.CategoryIdsRepeated,
    ParentMissing: CatalogErrors.ParentMissing,
    RelationMissing: CatalogErrors.RelationMissing,
    Cycle: CatalogErrors.Cycle,
    CategoryInUse: CatalogErrors.CategoryInUse,
  } as const;
}
