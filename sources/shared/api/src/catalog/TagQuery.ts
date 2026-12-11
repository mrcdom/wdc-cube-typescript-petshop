/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /tags` — the tags in use, with the localized name and the count, from most to least used.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestReply, RestResponse, RestRoute } from '../rest_types';
import { type TagRow } from './catalog_types';

/** The tags in use. */
export class TagQuery extends RestAction<TagQuery.Outcome> {
  static override readonly route: RestRoute = { method: 'GET', path: '/tags' };

  protected override decode(reply: RestReply): TagQuery.Outcome {
    return this.decoded(reply, { tags: reply.body as TagRow[] });
  }

  override encode(outcome: TagQuery.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.tags };
  }
}

export namespace TagQuery {
  export interface Outcome extends RestOutcome {
    tags: TagRow[];
  }
}
