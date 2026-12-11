/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /_demo/config` — latency, simulated failures and the origin of the database. Public, no simulation.
 */
import { RestAction } from '../rest_action';
import { Reply } from '../rest_reply';
import type { RestOutcome, RestProfiles, RestRoute } from '../rest_types';
import type { DemoConfig } from './demo_types';

/** The demo configuration. */
export class DemoConfigGet extends RestAction<DemoConfigGet.Outcome> {
  static override readonly route: RestRoute = { method: 'GET', path: '/_demo/config' };
  static override readonly profiles: RestProfiles = 'public';
  static override readonly simulated: boolean = false;
  static override readonly reply: Reply<DemoConfigGet.Outcome> = Reply.body('config');
}

export namespace DemoConfigGet {
  export interface Outcome extends RestOutcome {
    config: DemoConfig;
  }

  export const Errors = {} as const;
}
