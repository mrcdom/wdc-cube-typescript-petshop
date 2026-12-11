/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /img/customer/:file` — a customer's generated avatar. Address action: `new CustomerImageGet({ id: 1 }).url(session)`.
 */
import type { RestRoute } from '../rest_types';
import { DemoErrors } from './demo_types';
import { SvgImageAction, type ImageOutcome } from './images';

/** A customer's generated avatar. */
export class CustomerImageGet extends SvgImageAction<CustomerImageGet.Outcome, CustomerImageGet> {
  static override readonly route: RestRoute = { method: 'GET', path: '/img/customer/:file' };
}

export namespace CustomerImageGet {
  export type Outcome = ImageOutcome;

  export const Errors = { BadImageName: DemoErrors.BadImageName, NotFound: DemoErrors.CustomerNotFound } as const;
}
