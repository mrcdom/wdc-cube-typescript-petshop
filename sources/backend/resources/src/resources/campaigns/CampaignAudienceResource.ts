/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /campaigns/:id/audience` on the server: the audience of the body's filter (or, without it, the campaign's), with the
 * total and the first 50 customer rows. The body is lenient: anything that is not an object counts as empty.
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
    const { repo } = this.deps;
    const campaign = await findCampaign(repo, pathId(this.pathParams['id']));
    const body = lenientBody(this.body);
    const filter = typeof body['audienceFilter'] === 'string' ? body['audienceFilter'] : campaign.audienceFilter;
    const list = await audienceOf(repo, filter);
    const today = repo.context.today();
    const sample = await Promise.all(list.slice(0, 50).map((c) => customerRow(repo, c, today)));
    return this.outcome({ preview: { audienceFilter: filter, total: list.length, sample } });
  }
}
