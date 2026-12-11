/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `PUT /categories` — saves the whole category model (the list replaces the previous one; no cycles, no removing a
 * category with products). Managers only. Returns the saved categories.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestProfiles, RestReply, RestResponse, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { CatalogErrors, type Category } from './catalog_types';

/** Saves the category model. */
export class CategoryUpdate extends RestAction<CategoryUpdate.Outcome> {
  static override readonly route: RestRoute = { method: 'PUT', path: '/categories' };
  static override readonly profiles: RestProfiles = ['manager'] satisfies Profile[];

  /** The whole model (replaces the body). */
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
  /** The request body. */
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
