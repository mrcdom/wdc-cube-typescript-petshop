/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /img/avatar/:file` — a user's generated avatar. Address action: `new AvatarImageGet({ id: 1 }).url(session)`.
 */
import type { RestRoute } from '../rest_types';
import { DemoErrors } from './demo_types';
import { SvgImageAction, type ImageOutcome } from './images';

/** A user's generated avatar. */
export class AvatarImageGet extends SvgImageAction<AvatarImageGet.Outcome, AvatarImageGet> {
  static override readonly route: RestRoute = { method: 'GET', path: '/img/avatar/:file' };
}

export namespace AvatarImageGet {
  export type Outcome = ImageOutcome;

  export const Errors = { BadImageName: DemoErrors.BadImageName, NotFound: DemoErrors.UserNotFound } as const;
}
