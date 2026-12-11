/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /campaigns` on the server: the list (with the audience size and the banner URL), filtered by status. One query:
 * the recipient count is a field of the projection.
 */
import { CAMPAIGN_STATUSES, CampaignQuery } from 'petshop-shared-api';
import { CampaignCriteria, fetchAll } from 'petshop-backend-domain';
import type { ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { queryChoice } from '../../rest/params';
import { campaignSummaryOf, campaignSummaryProjection } from './campaign_rows';

export class CampaignQueryResource extends CampaignQuery {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<CampaignQuery.Outcome> {
    const status = queryChoice(this.queryParams, 'status', CAMPAIGN_STATUSES);
    const criteria = new CampaignCriteria();
    if (status) criteria.status().eq(status);
    const campaigns = (await fetchAll(this.deps.repo.campaigns, criteria.withProjection(campaignSummaryProjection()))).map(campaignSummaryOf);
    return this.outcome({ campaigns });
  }
}
