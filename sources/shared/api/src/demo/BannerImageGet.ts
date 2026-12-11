/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /img/banner/:file` — a campaign's generated banner (by the banner's or the campaign's id). Address action:
 * `new BannerImageGet().id(1).url(session)`.
 */
import type { RestRoute } from '../rest_types';
import { DemoErrors } from './demo_types';
import { SvgImageAction, type ImageOutcome } from './images';

/** A campaign's generated banner (by the banner's or the campaign's id). */
export class BannerImageGet extends SvgImageAction<BannerImageGet.Outcome> {
  static override readonly route: RestRoute = { method: 'GET', path: '/img/banner/:file' };

  /** Display width (`?w=`, 160 to 800; otherwise, the natural size). */
  width(width: number): this {
    this.queryParams['w'] = width;
    return this;
  }
}

export namespace BannerImageGet {
  export type Outcome = ImageOutcome;

  export const Errors = { BadImageName: DemoErrors.BadImageName } as const;
}
