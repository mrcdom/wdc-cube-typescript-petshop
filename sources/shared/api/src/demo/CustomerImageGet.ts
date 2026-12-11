/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `GET /img/customer/:file` — o avatar gerado de um tutor. Ação de endereço: `new CustomerImageGet().id(1).url(session)`.
 */
import type { RestRoute } from '../rest_types';
import { DemoErrors } from './demo_types';
import { SvgImageAction, type ImageOutcome } from './images';

/** O avatar gerado de um tutor. */
export class CustomerImageGet extends SvgImageAction<CustomerImageGet.Outcome> {
  static override readonly route: RestRoute = { method: 'GET', path: '/img/customer/:file' };
}

export namespace CustomerImageGet {
  export type Outcome = ImageOutcome;

  export const Errors = { BadImageName: DemoErrors.BadImageName, NotFound: DemoErrors.CustomerNotFound } as const;
}
