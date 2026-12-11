/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /campaigns/:id/audience` — the audience of a filter (the total and a sample of up to 50 customers), computed on the
 * server. Without a filter, the campaign's own applies.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestReply, RestResponse, RestRoute } from '../rest_types';
import { CampaignErrors, type AudiencePreview } from './campaign_types';

/** The audience preview. */
export class CampaignAudience extends RestAction<CampaignAudience.Outcome> {
  static override readonly route: RestRoute = { method: 'POST', path: '/campaigns/:id/audience' };

  /** The campaign. */
  id(id: number): this {
    this.pathParams['id'] = id;
    return this;
  }

  /** The request body; replaces the body. */
  fields(fields: CampaignAudience.Fields): this {
    this.body = fields;
    return this;
  }

  /** The filter to evaluate (absent: the campaign's). */
  audienceFilter(filter: string): this {
    return this.bodyField('audienceFilter', filter);
  }

  protected override decode(reply: RestReply): CampaignAudience.Outcome {
    return this.decoded(reply, { preview: reply.body as AudiencePreview });
  }

  override encode(outcome: CampaignAudience.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.preview };
  }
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
