/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `PUT /campaigns/:id` — saves a campaign not yet sent (absent fields stay as they are). Managers only.
 * Returns the saved campaign.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestProfiles, RestReply, RestResponse, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { CampaignErrors, type Campaign, type CampaignDraft, type CampaignStatus } from './campaign_types';

/** Saves a campaign. */
export class CampaignUpdate extends RestAction<CampaignUpdate.Outcome> {
  static override readonly route: RestRoute = { method: 'PUT', path: '/campaigns/:id' };
  static override readonly profiles: RestProfiles = ['manager'] satisfies Profile[];

  /** The campaign. */
  id(id: number): this {
    this.pathParams['id'] = id;
    return this;
  }

  /** The campaign fields; replaces the body. */
  fields(fields: CampaignUpdate.Fields): this {
    this.body = fields;
    return this;
  }

  /** Title (up to 120 characters). */
  title(title: string): this {
    return this.bodyField('title', title);
  }

  /** HTML content (sanitized on the server). */
  html(html: string): this {
    return this.bodyField('html', html);
  }

  /** Audience filter. */
  audienceFilter(filter: string): this {
    return this.bodyField('audienceFilter', filter);
  }

  /** Banner (`null`: no banner). */
  bannerId(id: number | null): this {
    return this.bodyField('bannerId', id);
  }

  /** Status (when scheduled or sent, the audience is frozen). */
  status(status: CampaignStatus): this {
    return this.bodyField('status', status);
  }

  protected override decode(reply: RestReply): CampaignUpdate.Outcome {
    return this.decoded(reply, { campaign: reply.body as Campaign });
  }

  override encode(outcome: CampaignUpdate.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.campaign };
  }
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
