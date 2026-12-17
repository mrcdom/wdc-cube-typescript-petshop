/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /campaigns` on the server: the list (with the audience size and the banner URL), filtered by status. One query:
 * the recipient count is a field of the projection.
 */
import { CampaignQuery } from 'petshop-shared-api';
import { CampaignCriteria, fetchAll } from 'petshop-backend-domain';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';
import { campaignFields, campaignSummaryOf } from './campaign_rows';
import { ProjectionValues } from 'wdc-persistence-domain';

const PV = ProjectionValues.INSTANCE;

export class CampaignQueryImpl extends ApiImpl<CampaignQuery> {
  constructor() {
    super(CampaignQuery);
  }

  async execute(action: CampaignQuery, session: ServerSession): Promise<CampaignQuery.Outcome> {
    const status = action.status;
    // the list row: the record's scalars and the recipient count (the recipients are not read)
    // prettier-ignore
    const campaigns = await fetchAll(session.repo.campaigns, new CampaignCriteria()
      .status().eq(status)
      .withProjection({
        ...campaignFields(),
        recipientCount: PV.i32,
      }));
    return action.outcome({ campaigns: campaigns.map(campaignSummaryOf) });
  }
}
