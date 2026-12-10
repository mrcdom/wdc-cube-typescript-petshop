/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `DELETE /campanhas/:id` — exclui uma campanha ainda não enviada. Só gerentes. 204.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestProfiles, RestReply, RestResponse, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { CampaignErrors } from './campaign_types';

/** Exclui uma campanha. */
export class CampaignDelete extends RestAction<CampaignDelete.Outcome> {
  static override readonly route: RestRoute = { method: 'DELETE', path: '/campanhas/:id' };
  static override readonly profiles: RestProfiles = ['gerente'] satisfies Profile[];

  /** A campanha. */
  id(id: number): this {
    this.pathParams['id'] = id;
    return this;
  }

  protected override decode(reply: RestReply): CampaignDelete.Outcome {
    return this.decoded(reply, {});
  }

  override encode(outcome: CampaignDelete.Outcome): RestResponse {
    return { status: outcome.status };
  }
}

export namespace CampaignDelete {
  export type Outcome = RestOutcome;

  export const Errors = {
    NotFound: CampaignErrors.NotFound,
    SentDelete: CampaignErrors.SentDelete,
  } as const;
}
