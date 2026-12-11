/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /campaigns/:id/audience` — the audience of a filter (the total and a sample of up to 50 customers), computed on the
 * server. Without a filter, the campaign's own applies.
 */
import { RestAction } from '../rest_action';
import { body, path } from '../rest_fields';
import { Reply } from '../rest_reply';
import { id, lenient } from '../codecs/index';
import type { RestOutcome, RestRoute } from '../rest_types';
import { CampaignErrors, type AudiencePreview } from './campaign_types';

/** The audience preview. */
export class CampaignAudience extends RestAction<CampaignAudience.Outcome, CampaignAudience> {
  static override readonly route: RestRoute = { method: 'POST', path: '/campaigns/:id/audience' };
  static override readonly reply: Reply<CampaignAudience.Outcome> = Reply.body('preview');

  // prettier-ignore
  /** The campaign. */
  @path('id', id) id!: number;
  // prettier-ignore
  /** The body: the filter to evaluate (absent: the campaign's). */
  @body(lenient)  fields!: CampaignAudience.Fields;
}

export namespace CampaignAudience {
  export interface Fields {
    audienceFilter?: string;
  }

  export interface Outcome extends RestOutcome {
    preview: AudiencePreview;
  }

  export const Errors = {
    NotFound: CampaignErrors.NotFound,
  } as const;
}
