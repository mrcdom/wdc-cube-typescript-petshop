/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `PUT /campaigns/:id` on the server: a sent campaign cannot be changed (409); absent fields stay as they are. Writes
 * the record's fields that changed (the recipients rewritten only when they did).
 */
import { CampaignUpdate } from 'petshop-shared-api';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';
import { findCampaign, readCampaign } from './campaign_mapping';
import { campaignBeanOf, campaignOf, campaignRecordProjection } from './campaign_rows';

export class CampaignUpdateImpl extends ApiImpl<CampaignUpdate> {
  constructor() {
    super(CampaignUpdate);
  }

  async execute(action: CampaignUpdate, session: ServerSession): Promise<CampaignUpdate.Outcome> {
    const { repo } = session;
    const current = await findCampaign(repo, action.id);
    const campaign = campaignBeanOf({ ...current, ...(await readCampaign(repo, action.fields, current)) });
    await repo.campaigns.update(campaign, campaignBeanOf(current), campaignRecordProjection());
    return action.outcome({ campaign: campaignOf(campaign) });
  }
}
