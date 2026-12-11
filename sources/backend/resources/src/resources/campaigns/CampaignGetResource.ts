/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `GET /campaigns/:id` no servidor.
 */
import { CampaignGet } from 'petshop-shared-api';
import { pathId, type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { findCampaign } from './campaign_mapping';

export class CampaignGetResource extends CampaignGet {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<CampaignGet.Outcome> {
    return this.outcome({ campaign: await findCampaign(this.deps.data, pathId(this.pathParams['id'])) });
  }
}
