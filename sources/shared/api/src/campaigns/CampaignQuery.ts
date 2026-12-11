/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /campaigns` — the campaigns (all, or only those with status `status`).
 */
import { RestAction } from '../rest_action';
import { query } from '../rest_fields';
import { Reply } from '../rest_reply';
import { choice } from '../codecs/index';
import type { RestOutcome, RestRoute } from '../rest_types';
import { CAMPAIGN_STATUSES, type CampaignStatus, type CampaignSummary } from './campaign_types';

/** The campaigns. */
export class CampaignQuery extends RestAction<CampaignQuery.Outcome, CampaignQuery> {
  static override readonly route: RestRoute = { method: 'GET', path: '/campaigns' };
  static override readonly reply: Reply<CampaignQuery.Outcome> = Reply.body('campaigns');

  // prettier-ignore
  /** Only those with the status (absent: all). */
  @query('status', choice(CAMPAIGN_STATUSES)) status?: CampaignStatus;
}

export namespace CampaignQuery {
  export interface Outcome extends RestOutcome {
    campaigns: CampaignSummary[];
  }
}
