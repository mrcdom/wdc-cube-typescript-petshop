/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /img/banner/:file` on the server: by the banner or campaign id; without a campaign, the store name.
 */
import { BannerImageGet } from 'petshop-shared-api';
import { CampaignCriteria, fetchOne } from 'petshop-backend-domain';
import { ProjectionValues } from 'wdc-framework-domain';
import { bannerSvg } from '../../images/svg';
import type { ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { svgBinary, svgId } from './demo_mapping';

const PV = ProjectionValues.INSTANCE;

export class BannerImageGetResource extends BannerImageGet {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<BannerImageGet.Outcome> {
    const { repo } = this.deps;
    const id = svgId(this.pathParams['file']);
    // prettier-ignore
    const byBanner = await fetchOne(repo.campaigns, new CampaignCriteria()
      .bannerId().eq(id)
      .withProjection({ id: PV.i64, title: PV.str }));
    // prettier-ignore
    const campaign = byBanner ?? (await repo.campaigns.fetchById(id, { id: PV.i64, title: PV.str }));

    const body = bannerSvg(id, campaign?.title ?? 'Patas & Cia');
    // `?w=` gives the display size (the drawing is the same): the TBanner shows the image at its natural size
    const width = Number(this.queryParams['w']);
    if (!Number.isInteger(width) || width < 160 || width > 800) return this.outcome({ image: svgBinary(body) });
    const sized = body.replace('width="800" height="240"', `width="${width}" height="${Math.round((width * 240) / 800)}"`);
    return this.outcome({ image: svgBinary(sized) });
  }
}
