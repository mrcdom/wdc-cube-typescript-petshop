/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `DELETE /campaigns/:id` — deletes a campaign not yet sent. Managers only. 204.
 */
import { RestAction } from '../rest_action';
import { path } from '../rest_fields';
import { Reply } from '../rest_reply';
import { id } from '../codecs/index';
import type { RestOutcome, RestProfiles, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { CampaignErrors } from './campaign_types';

/** Deletes a campaign. */
export class CampaignDelete extends RestAction<CampaignDelete.Outcome, CampaignDelete> {
  static override readonly route: RestRoute = { method: 'DELETE', path: '/campaigns/:id' };
  static override readonly profiles: RestProfiles = ['manager'] satisfies Profile[];
  static override readonly reply: Reply<CampaignDelete.Outcome> = Reply.empty();

  // prettier-ignore
  /** The campaign. */
  @path('id', id) id!: number;
}

export namespace CampaignDelete {
  export type Outcome = RestOutcome;

  export const Errors = {
    NotFound: CampaignErrors.NotFound,
    SentDelete: CampaignErrors.SentDelete,
  } as const;
}
