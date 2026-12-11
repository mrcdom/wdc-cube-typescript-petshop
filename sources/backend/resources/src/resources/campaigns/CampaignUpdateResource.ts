/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `PUT /campaigns/:id` on the server: a sent campaign cannot be changed (409); absent fields stay as they are.
 */
import { CampaignUpdate } from 'petshop-shared-api';
import { objectBody, pathId, type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { findCampaign, readCampaign } from './campaign_mapping';

export class CampaignUpdateResource extends CampaignUpdate {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<CampaignUpdate.Outcome> {
    const { data } = this.deps;
    const current = await findCampaign(data, pathId(this.pathParams['id']));
    const campaign = await data.campaigns.save({ ...current, ...(await readCampaign(data, objectBody(this.body), current)) });
    return this.outcome({ campaign });
  }
}
