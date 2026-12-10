/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `GET /tags` — as tags em uso, com o nome no idioma e a contagem, da mais usada à menos usada.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestReply, RestResponse, RestRoute } from '../rest_types';
import { type TagRow } from './catalog_types';

/** As tags em uso. */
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
