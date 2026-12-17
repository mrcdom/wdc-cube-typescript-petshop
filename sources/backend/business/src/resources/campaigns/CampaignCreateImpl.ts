/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /campaigns` on the server: validates and saves; 201.
 */
import { CampaignCreate } from 'petshop-shared-api';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';
import { readCampaign } from './campaign_mapping';
import { campaignBeanOf, campaignOf } from './campaign_rows';

export class CampaignCreateImpl extends ApiImpl<CampaignCreate> {
  constructor() {
    super(CampaignCreate);
  }

  async execute(action: CampaignCreate, session: ServerSession): Promise<CampaignCreate.Outcome> {
    const { repo } = session;
    const campaign = campaignBeanOf(await readCampaign(repo, action.fields));
    await repo.campaigns.insert(campaign);
    return action.outcome({ campaign: campaignOf(campaign) }, 201);
  }
}
