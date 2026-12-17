/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /img/banner/:file` on the server: by the banner or campaign id; without a campaign, the store name.
 */
import { BannerImageGet } from 'petshop-shared-api';
import { CampaignCriteria, fetchOne } from 'petshop-backend-domain';
import { ProjectionValues } from 'wdc-persistence-domain';
import { bannerSvg } from '../../images/svg';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';
import { svgBinary } from './demo_mapping';

const PV = ProjectionValues.INSTANCE;

export class BannerImageGetImpl extends ApiImpl<BannerImageGet> {
  constructor() {
    super(BannerImageGet);
  }

  async execute(action: BannerImageGet, session: ServerSession): Promise<BannerImageGet.Outcome> {
    const { repo } = session;
    const id = action.id;
    // prettier-ignore
    const byBanner = await fetchOne(repo.campaigns, new CampaignCriteria()
      .bannerId().eq(id)
      .withProjection({ id: PV.i64, title: PV.str }));
    // prettier-ignore
    const campaign = byBanner ?? (await repo.campaigns.fetchById(id, { id: PV.i64, title: PV.str }));

    const body = bannerSvg(id, campaign?.title ?? 'Patas & Cia');
    // `?w=` gives the display size (the drawing is the same): the TBanner shows the image at its natural size
    const width = action.width ?? Number.NaN;
    if (!Number.isInteger(width) || width < 160 || width > 800) return action.outcome({ image: svgBinary(body) });
    const sized = body.replace('width="800" height="240"', `width="${width}" height="${Math.round((width * 240) / 800)}"`);
    return action.outcome({ image: svgBinary(sized) });
  }
}
