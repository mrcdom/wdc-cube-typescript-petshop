/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `DELETE /campaigns/:id` on the server: a sent campaign cannot be deleted (409); 204.
 */
import { CampaignDelete } from 'petshop-shared-api';
import { CampaignCriteria } from 'petshop-backend-domain';
import { fail } from '../../rest/resource';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';
import { findCampaign } from './campaign_mapping';

export class CampaignDeleteImpl extends ApiImpl<CampaignDelete> {
  constructor() {
    super(CampaignDelete);
  }

  async execute(action: CampaignDelete, session: ServerSession): Promise<CampaignDelete.Outcome> {
    const { repo } = session;
    const campaign = await findCampaign(repo, action.id);
    if (campaign.status === 'sent') throw fail(CampaignDelete.Errors.SentDelete, 'campaigns.sentDelete');
    await repo.campaigns.delete(new CampaignCriteria().campaignId().eq(campaign.id));
    return action.outcome({}, 204);
  }
}
