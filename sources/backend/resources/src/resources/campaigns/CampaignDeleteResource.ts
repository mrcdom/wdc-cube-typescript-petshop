/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `DELETE /campaigns/:id` on the server: a sent campaign cannot be deleted (409); 204.
 */
import { CampaignDelete } from 'petshop-shared-api';
import { CampaignCriteria } from 'petshop-backend-domain';
import { fail, pathId, type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { findCampaign } from './campaign_mapping';

export class CampaignDeleteResource extends CampaignDelete {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<CampaignDelete.Outcome> {
    const { repo } = this.deps;
    const campaign = await findCampaign(repo, pathId(this.pathParams['id']));
    if (campaign.status === 'sent') throw fail(CampaignDelete.Errors.SentDelete, 'campaigns.sentDelete');
    await repo.campaigns.delete(new CampaignCriteria().campaignId().eq(campaign.id));
    return this.outcome({}, 204);
  }
}
