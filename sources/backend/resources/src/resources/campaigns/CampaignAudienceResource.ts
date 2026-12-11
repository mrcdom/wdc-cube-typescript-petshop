/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /campaigns/:id/audience` on the server: o público do filtro do corpo (ou, sem ele, o da campanha), com o
 * total e as primeiras 50 linhas de tutor. O corpo é tolerante: o que não for objeto conta como vazio.
 */
import { CampaignAudience } from 'petshop-shared-api';
import { lenientBody, pathId, type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { customerRow } from '../shared-data';
import { audienceOf, findCampaign } from './campaign_mapping';

export class CampaignAudienceResource extends CampaignAudience {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<CampaignAudience.Outcome> {
    const { data } = this.deps;
    const campaign = await findCampaign(data, pathId(this.pathParams['id']));
    const body = lenientBody(this.body);
    const filter = typeof body['audienceFilter'] === 'string' ? body['audienceFilter'] : campaign.audienceFilter;
    const list = await audienceOf(data, filter);
    const today = data.context.today();
    const sample = await Promise.all(list.slice(0, 50).map((c) => customerRow(data, c, today)));
    return this.outcome({ preview: { audienceFilter: filter, total: list.length, sample } });
  }
}
