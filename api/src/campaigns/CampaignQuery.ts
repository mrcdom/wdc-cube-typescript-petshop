/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `GET /campanhas` — as campanhas (todas, ou só as da situação `situacao`).
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestReply, RestResponse, RestRoute } from '../rest_types';
import type { CampaignStatus, CampaignSummary } from './campaign_types';

/** As campanhas. */
export class CampaignQuery extends RestAction<CampaignQuery.Outcome> {
  static override readonly route: RestRoute = { method: 'GET', path: '/campanhas' };

  /** Só as da situação (`undefined`: todas). */
  status(status: CampaignStatus | undefined): this {
    this.queryParams['situacao'] = status;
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
