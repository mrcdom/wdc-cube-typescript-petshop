/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /campaigns` — creates a campaign (no status: draft; when scheduled or sent, the audience is frozen). Managers
 * only. 201 with the created campaign.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestProfiles, RestReply, RestResponse, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { CampaignErrors, type Campaign, type CampaignDraft, type CampaignStatus } from './campaign_types';

/** Creates a campaign. */
export class CampaignCreate extends RestAction<CampaignCreate.Outcome> {
  static override readonly route: RestRoute = { method: 'POST', path: '/campaigns' };
  static override readonly profiles: RestProfiles = ['manager'] satisfies Profile[];

  /** The campaign fields; replaces the body. */
  fields(fields: CampaignCreate.Fields): this {
    this.body = fields;
    return this;
  }

  /** Title (up to 120 characters; required). */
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

  /** Status. */
  status(status: CampaignStatus): this {
    return this.bodyField('status', status);
  }

  protected override decode(reply: RestReply): CampaignCreate.Outcome {
    return this.decoded(reply, { campaign: reply.body as Campaign });
  }

  override encode(outcome: CampaignCreate.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.campaign };
  }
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
