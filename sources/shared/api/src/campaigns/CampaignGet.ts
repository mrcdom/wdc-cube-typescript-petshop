/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /campaigns/:id` — a campaign.
 */
import { RestAction } from '../rest_action';
import { path } from '../rest_fields';
import { Reply } from '../rest_reply';
import { id } from '../codecs/index';
import type { RestOutcome, RestRoute } from '../rest_types';
import { CampaignErrors, type Campaign } from './campaign_types';

/** A campaign. */
export class CampaignGet extends RestAction<CampaignGet.Outcome, CampaignGet> {
  static override readonly route: RestRoute = { method: 'GET', path: '/campaigns/:id' };
  static override readonly reply: Reply<CampaignGet.Outcome> = Reply.body('campaign');

  // prettier-ignore
  /** The campaign. */
  @path('id', id) id!: number;
}

export namespace CampaignGet {
  export interface Outcome extends RestOutcome {
    campaign: Campaign;
  }

  export const Errors = {
    NotFound: CampaignErrors.NotFound,
  } as const;
}
