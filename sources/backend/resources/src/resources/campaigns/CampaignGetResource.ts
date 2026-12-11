/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /campaigns/:id` on the server.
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
    return this.outcome({ campaign: await findCampaign(this.deps.repo, pathId(this.pathParams['id'])) });
  }
}
