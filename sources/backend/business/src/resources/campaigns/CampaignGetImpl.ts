/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /campaigns/:id` on the server.
 */
import { CampaignGet } from 'petshop-shared-api';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';
import { findCampaign } from './campaign_mapping';

export class CampaignGetImpl extends ApiImpl<CampaignGet> {
  constructor() {
    super(CampaignGet);
  }

  async execute(action: CampaignGet, session: ServerSession): Promise<CampaignGet.Outcome> {
    return action.outcome({ campaign: await findCampaign(session.repo, action.id) });
  }
}
