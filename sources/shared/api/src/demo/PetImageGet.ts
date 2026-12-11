/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /img/pet/:file` — a pet's generated photo. Address action: `new PetImageGet().id(1).url(session)`.
 */
import type { RestRoute } from '../rest_types';
import { DemoErrors } from './demo_types';
import { SvgImageAction, type ImageOutcome } from './images';

/** A pet's generated photo. */
export class PetImageGet extends SvgImageAction<PetImageGet.Outcome> {
  static override readonly route: RestRoute = { method: 'GET', path: '/img/pet/:file' };

  /** Drawing variant (`?v=`). */
  variant(variant: number): this {
    this.queryParams['v'] = variant;
    return this;
  }
}

export namespace PetImageGet {
  export type Outcome = ImageOutcome;

  export const Errors = { BadImageName: DemoErrors.BadImageName, NotFound: DemoErrors.PetNotFound } as const;
}
