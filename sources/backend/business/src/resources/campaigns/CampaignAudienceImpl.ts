/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /campaigns/:id/audience` on the server: the audience of the body's filter (or, without it, the campaign's), with the
 * total and the first 50 customer rows. The body is lenient: anything that is not an object counts as empty.
 *
 * The campaign comes from its own action, run in the process (`CampaignGet`, the API the client calls: its 404
 * included), in this request's context.
 */
import { CampaignAudience, CampaignGet } from 'petshop-shared-api';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';
import { customerRowsOf } from '../shared-data';
import { audienceOf } from './campaign_mapping';

export class CampaignAudienceImpl extends ApiImpl<CampaignAudience> {
  constructor() {
    super(CampaignAudience);
  }

  async execute(action: CampaignAudience, session: ServerSession): Promise<CampaignAudience.Outcome> {
    const { repo } = session;
    const { campaign } = await new CampaignGet({ id: action.id }).run(session);
    const body = action.fields;
    const filter = typeof body['audienceFilter'] === 'string' ? body['audienceFilter'] : campaign.audienceFilter;
    const list = await audienceOf(repo, filter);
    const sample = await customerRowsOf(repo, list.slice(0, 50), repo.context.today());
    return action.outcome({ preview: { audienceFilter: filter, total: list.length, sample } });
  }
}
