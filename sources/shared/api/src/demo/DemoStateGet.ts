/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /_demo/state` — the origin of the database, the configuration, the records per collection and the journal. Public, no
 * simulation.
 */
import { RestAction } from '../rest_action';
import { Reply } from '../rest_reply';
import type { RestOutcome, RestProfiles, RestRoute } from '../rest_types';
import type { DemoState } from './demo_types';

/** The state of the demo database. */
export class DemoStateGet extends RestAction<DemoStateGet.Outcome> {
  static override readonly route: RestRoute = { method: 'GET', path: '/_demo/state' };
  static override readonly profiles: RestProfiles = 'public';
  static override readonly simulated: boolean = false;
  static override readonly reply: Reply<DemoStateGet.Outcome> = Reply.body('state');
}

export namespace DemoStateGet {
  export interface Outcome extends RestOutcome {
    state: DemoState;
  }

  export const Errors = {} as const;
}
