/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `PUT /categories` — saves the whole category model (the list replaces the previous one; no cycles, no removing a
 * category with products). Managers only. Returns the saved categories.
 */
import { RestAction } from '../rest_action';
import { body } from '../rest_fields';
import { Reply } from '../rest_reply';
import { array } from '../codecs/index';
import type { RestOutcome, RestProfiles, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { CatalogErrors, type Category } from './catalog_types';

/** Saves the category model. */
export class CategoryUpdate extends RestAction<CategoryUpdate.Outcome, CategoryUpdate> {
  static override readonly route: RestRoute = { method: 'PUT', path: '/categories' };
  static override readonly profiles: RestProfiles = ['manager'] satisfies Profile[];
  static override readonly reply: Reply<CategoryUpdate.Outcome> = Reply.body('categories');

  // prettier-ignore
  /** The whole model. */
  @body(array) categories!: CategoryUpdate.Fields;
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
