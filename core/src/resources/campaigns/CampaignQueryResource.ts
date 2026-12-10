/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `GET /campanhas` no servidor: a lista (com o tamanho do público e o endereço do banner), filtrada pela situação.
 */
import { CAMPAIGN_STATUSES, CampaignQuery } from 'petshop-api';
import { CampaignCriteria } from '../../data/criteria';
import type { ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { queryChoiceOf } from './campaign_mapping';

export class CampaignQueryResource extends CampaignQuery {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<CampaignQuery.Outcome> {
    const status = queryChoiceOf(this.queryParams['situacao'], 'situacao', CAMPAIGN_STATUSES);
    const criteria = new CampaignCriteria();
    if (status) criteria.status().eq(status);
    const campaigns = (await this.deps.data.campaigns.list(criteria)).map(({ recipientIds, ...c }) => ({
      ...c,
      recipientCount: recipientIds.length,
      bannerUrl: c.bannerId ? `img/banner/${c.bannerId}.svg` : null,
    }));
    return this.outcome({ campaigns });
  }
}
