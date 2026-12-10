/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `GET /img/avatar/:file` — o avatar gerado de um usuário. Ação de endereço: `new AvatarImageGet().id(1).url(session)`.
 */
import type { RestRoute } from '../rest_types';
import { DemoErrors } from './demo_types';
import { SvgImageAction, type ImageOutcome } from './images';

/** O avatar gerado de um usuário. */
export class AvatarImageGet extends SvgImageAction<AvatarImageGet.Outcome> {
  static override readonly route: RestRoute = { method: 'GET', path: '/img/avatar/:file' };
}

export namespace AvatarImageGet {
  export type Outcome = ImageOutcome;

  export const Errors = { BadImageName: DemoErrors.BadImageName, NotFound: DemoErrors.UserNotFound } as const;
}
