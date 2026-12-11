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
import { campaignFields, campaignSummaryOf } from './campaign_rows';
import { ProjectionValues } from 'wdc-framework-domain';

const PV = ProjectionValues.INSTANCE;

export class CampaignQueryResource extends CampaignQuery {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<CampaignQuery.Outcome> {
    const status = queryChoice(this.queryParams, 'status', CAMPAIGN_STATUSES);
    // the list row: the record's scalars and the recipient count (the recipients are not read)
    // prettier-ignore
    const campaigns = await fetchAll(this.deps.repo.campaigns, new CampaignCriteria()
      .status().eq(status)
      .withProjection({
        ...campaignFields(),
        recipientCount: PV.i32,
      }));
    return this.outcome({ campaigns: campaigns.map(campaignSummaryOf) });
  }
}
