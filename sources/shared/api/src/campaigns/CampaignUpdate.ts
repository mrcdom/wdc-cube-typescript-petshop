/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `PUT /campaigns/:id` — saves a campaign not yet sent (absent fields stay as they are). Managers only.
 * Returns the saved campaign.
 */
import { RestAction } from '../rest_action';
import { body, path } from '../rest_fields';
import { Reply } from '../rest_reply';
import { id, object } from '../codecs/index';
import type { RestOutcome, RestProfiles, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { CampaignErrors, type Campaign, type CampaignDraft } from './campaign_types';

/** Saves a campaign. */
export class CampaignUpdate extends RestAction<CampaignUpdate.Outcome, CampaignUpdate> {
  static override readonly route: RestRoute = { method: 'PUT', path: '/campaigns/:id' };
  static override readonly profiles: RestProfiles = ['manager'] satisfies Profile[];
  static override readonly reply: Reply<CampaignUpdate.Outcome> = Reply.body('campaign');

  // prettier-ignore
  /** The campaign. */
  @path('id', id) id!: number;
  // prettier-ignore
  /** The fields to save (absent ones stay as they are). */
  @body(object)   fields!: CampaignUpdate.Fields;
}

export namespace CampaignUpdate {
  export type Fields = Partial<CampaignDraft>;

  export interface Outcome extends RestOutcome {
    campaign: Campaign;
  }

  export const Errors = {
    NotFound: CampaignErrors.NotFound,
    SentReadOnly: CampaignErrors.SentReadOnly,
    Invalid: CampaignErrors.Invalid,
  } as const;
}
