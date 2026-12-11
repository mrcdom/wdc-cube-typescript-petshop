/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `GET /campaigns/:id` — uma campanha.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestReply, RestResponse, RestRoute } from '../rest_types';
import { CampaignErrors, type Campaign } from './campaign_types';

/** Uma campanha. */
export class CampaignGet extends RestAction<CampaignGet.Outcome> {
  static override readonly route: RestRoute = { method: 'GET', path: '/campaigns/:id' };

  /** A campanha. */
  id(id: number): this {
    this.pathParams['id'] = id;
    return this;
  }

  protected override decode(reply: RestReply): CampaignGet.Outcome {
    return this.decoded(reply, { campaign: reply.body as Campaign });
  }

  override encode(outcome: CampaignGet.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.campaign };
  }
}

export namespace CampaignGet {
  export interface Outcome extends RestOutcome {
    campaign: Campaign;
  }

  export const Errors = {
    NotFound: CampaignErrors.NotFound,
  } as const;
}
