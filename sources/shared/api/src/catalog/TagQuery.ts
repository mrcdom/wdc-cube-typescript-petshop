/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /tags` — the tags in use, with the localized name and the count, from most to least used.
 */
import { RestAction } from '../rest_action';
import { Reply } from '../rest_reply';
import type { RestOutcome, RestRoute } from '../rest_types';
import { type TagRow } from './catalog_types';

/** The tags in use. */
export class TagQuery extends RestAction<TagQuery.Outcome> {
  static override readonly route: RestRoute = { method: 'GET', path: '/tags' };
  static override readonly reply: Reply<TagQuery.Outcome> = Reply.body('tags');
}

export namespace TagQuery {
  export interface Outcome extends RestOutcome {
    tags: TagRow[];
  }
}
