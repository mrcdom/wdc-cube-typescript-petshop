/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /campaigns` — the campaigns (all, or only those with status `status`).
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestReply, RestResponse, RestRoute } from '../rest_types';
import type { CampaignStatus, CampaignSummary } from './campaign_types';

/** The campaigns. */
export class CampaignQuery extends RestAction<CampaignQuery.Outcome> {
  static override readonly route: RestRoute = { method: 'GET', path: '/campaigns' };

  /** Only those with the status (`undefined`: all). */
  status(status: CampaignStatus | undefined): this {
    this.queryParams['status'] = status;
    return this;
  }

  protected override decode(reply: RestReply): CampaignQuery.Outcome {
    return this.decoded(reply, { campaigns: reply.body as CampaignSummary[] });
  }

  override encode(outcome: CampaignQuery.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.campaigns };
  }
}

export namespace CampaignQuery {
  export interface Outcome extends RestOutcome {
    campaigns: CampaignSummary[];
  }
}
