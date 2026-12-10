/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `GET /img/banner/:file` — o banner gerado de uma campanha (pelo id do banner ou da campanha). Ação de endereço:
 * `new BannerImageGet().id(1).url(session)`.
 */
import type { RestRoute } from '../rest_types';
import { DemoErrors } from './demo_types';
import { SvgImageAction, type ImageOutcome } from './images';

/** O banner gerado de uma campanha (pelo id do banner ou da campanha). */
export class BannerImageGet extends SvgImageAction<BannerImageGet.Outcome> {
  static override readonly route: RestRoute = { method: 'GET', path: '/img/banner/:file' };

  /** Largura de exibição (`?w=`, 160 a 800; fora disso, o tamanho natural). */
  width(width: number): this {
    this.queryParams['w'] = width;
    return this;
  }
}

export namespace BannerImageGet {
  export type Outcome = ImageOutcome;

  export const Errors = { BadImageName: DemoErrors.BadImageName } as const;
}
