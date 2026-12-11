/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /img/banner/:file` on the server: pelo id do banner ou da campanha; sem campanha, o nome da loja.
 */
import { BannerImageGet } from 'petshop-shared-api';
import { CampaignCriteria } from 'petshop-backend-domain';
import { bannerSvg } from '../../images/svg';
import type { ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { svgBinary, svgId } from './demo_mapping';

export class BannerImageGetResource extends BannerImageGet {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<BannerImageGet.Outcome> {
    const { data } = this.deps;
    const id = svgId(this.pathParams['file']);
    const [byBanner] = await data.campaigns.fetch(new CampaignCriteria().bannerId().eq(id), 0, 1);
    const campaign = byBanner ?? (await data.campaigns.fetchById(id));
    const body = bannerSvg(id, campaign?.title ?? 'Patas & Cia');
    // `?w=` dá o tamanho de exibição (o desenho é o mesmo): o TBanner mostra a imagem no tamanho natural
    const width = Number(this.queryParams['w']);
    if (!Number.isInteger(width) || width < 160 || width > 800) return this.outcome({ image: svgBinary(body) });
    const sized = body.replace('width="800" height="240"', `width="${width}" height="${Math.round((width * 240) / 800)}"`);
    return this.outcome({ image: svgBinary(sized) });
  }
}
