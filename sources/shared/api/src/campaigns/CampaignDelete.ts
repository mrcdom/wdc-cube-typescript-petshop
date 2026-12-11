/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `DELETE /campaigns/:id` — deletes a campaign not yet sent. Managers only. 204.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestProfiles, RestReply, RestResponse, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { CampaignErrors } from './campaign_types';

/** Deletes a campaign. */
export class CampaignDelete extends RestAction<CampaignDelete.Outcome> {
  static override readonly route: RestRoute = { method: 'DELETE', path: '/campaigns/:id' };
  static override readonly profiles: RestProfiles = ['manager'] satisfies Profile[];

  /** The campaign. */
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
