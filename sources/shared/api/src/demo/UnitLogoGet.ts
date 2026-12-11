/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /img/unit/:file` — a unit's generated logo. Address action: `new UnitLogoGet({ id: 1 }).url(session)`.
 */
import type { RestRoute } from '../rest_types';
import { DemoErrors } from './demo_types';
import { SvgImageAction, type ImageOutcome } from './images';

/** A unit's generated logo. */
export class UnitLogoGet extends SvgImageAction<UnitLogoGet.Outcome, UnitLogoGet> {
  static override readonly route: RestRoute = { method: 'GET', path: '/img/unit/:file' };
}

export namespace UnitLogoGet {
  export type Outcome = ImageOutcome;

  export const Errors = { BadImageName: DemoErrors.BadImageName, NotFound: DemoErrors.UnitNotFound } as const;
}
