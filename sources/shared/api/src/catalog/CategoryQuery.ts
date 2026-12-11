/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /categories` — the categories, with the product count (its own and its descendants').
 */
import { RestAction } from '../rest_action';
import { Reply } from '../rest_reply';
import type { RestOutcome, RestRoute } from '../rest_types';
import { type CategoryRow } from './catalog_types';

/** The categories. */
export class CategoryQuery extends RestAction<CategoryQuery.Outcome> {
  static override readonly route: RestRoute = { method: 'GET', path: '/categories' };
  static override readonly reply: Reply<CategoryQuery.Outcome> = Reply.body('categories');
}

export namespace CategoryQuery {
  export interface Outcome extends RestOutcome {
    categories: CategoryRow[];
  }
}
