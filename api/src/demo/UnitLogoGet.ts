/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `GET /img/unidade/:file` — o logo gerado de uma unidade. Ação de endereço: `new UnitLogoGet().id(1).url(session)`.
 */
import type { RestRoute } from '../rest_types';
import { DemoErrors } from './demo_types';
import { SvgImageAction, type ImageOutcome } from './images';

/** O logo gerado de uma unidade. */
export class UnitLogoGet extends SvgImageAction<UnitLogoGet.Outcome> {
  static override readonly route: RestRoute = { method: 'GET', path: '/img/unidade/:file' };
}

export namespace UnitLogoGet {
  export type Outcome = ImageOutcome;

  export const Errors = { BadImageName: DemoErrors.BadImageName, NotFound: DemoErrors.UnitNotFound } as const;
}
