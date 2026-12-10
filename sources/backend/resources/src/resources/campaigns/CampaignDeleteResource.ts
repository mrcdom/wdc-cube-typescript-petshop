/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `DELETE /campanhas/:id` no servidor: a campanha enviada não se exclui (409); 204.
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
    const { data } = this.deps;
    const campaign = await findCampaign(data, pathId(this.pathParams['id']));
    if (campaign.status === 'enviada') throw fail(CampaignDelete.Errors.SentDelete, 'campaigns.sentDelete');
    await data.campaigns.delete(new CampaignCriteria().campaignId().eq(campaign.id));
    return this.outcome({}, 204);
  }
}
