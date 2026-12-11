/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /campaigns` — creates a campaign (no status: draft; when scheduled or sent, the audience is frozen). Managers
 * only. 201 with the created campaign.
 */
import { RestAction } from '../rest_action';
import { body } from '../rest_fields';
import { Reply } from '../rest_reply';
import { object } from '../codecs/index';
import type { RestOutcome, RestProfiles, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { CampaignErrors, type Campaign, type CampaignDraft } from './campaign_types';

/** Creates a campaign. */
export class CampaignCreate extends RestAction<CampaignCreate.Outcome, CampaignCreate> {
  static override readonly route: RestRoute = { method: 'POST', path: '/campaigns' };
  static override readonly profiles: RestProfiles = ['manager'] satisfies Profile[];
  static override readonly reply: Reply<CampaignCreate.Outcome> = Reply.body('campaign');

  // prettier-ignore
  /** The campaign fields. */
  @body(object) fields!: CampaignCreate.Fields;
}

export namespace CampaignCreate {
  /** The request body (`title` required). */
  export type Fields = Partial<CampaignDraft>;

  export interface Outcome extends RestOutcome {
    campaign: Campaign;
  }

  export const Errors = {
    Invalid: CampaignErrors.Invalid,
  } as const;
}
