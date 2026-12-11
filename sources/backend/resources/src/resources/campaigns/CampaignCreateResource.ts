/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /campaigns` on the server: validates and saves; 201.
 */
import { CampaignCreate } from 'petshop-shared-api';
import { objectBody, type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { readCampaign } from './campaign_mapping';

export class CampaignCreateResource extends CampaignCreate {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<CampaignCreate.Outcome> {
    const { data } = this.deps;
    const campaign = await data.campaigns.create(await readCampaign(data, objectBody(this.body)));
    return this.outcome({ campaign }, 201);
  }
}
