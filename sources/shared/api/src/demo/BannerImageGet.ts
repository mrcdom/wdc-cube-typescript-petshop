/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /img/banner/:file` — a campaign's generated banner (by the banner's or the campaign's id). Address action:
 * `new BannerImageGet({ id: 1, width: 320 }).url(session)`.
 */
import { query } from '../rest_fields';
import { num } from '../codecs/index';
import type { RestRoute } from '../rest_types';
import { DemoErrors } from './demo_types';
import { SvgImageAction, type ImageOutcome } from './images';

/** A campaign's generated banner (by the banner's or the campaign's id). */
export class BannerImageGet extends SvgImageAction<BannerImageGet.Outcome, BannerImageGet> {
  static override readonly route: RestRoute = { method: 'GET', path: '/img/banner/:file' };

  // prettier-ignore
  /** Display width (`?w=`, 160 to 800; otherwise, the natural size). */
  @query('w', num) width?: number;
}

export namespace BannerImageGet {
  export type Outcome = ImageOutcome;

  export const Errors = { BadImageName: DemoErrors.BadImageName } as const;
}
