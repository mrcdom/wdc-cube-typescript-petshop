/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /_demo/config` — latency, simulated failures and the origin of the database. Public, no simulation.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestProfiles, RestReply, RestResponse, RestRoute } from '../rest_types';
import type { DemoConfig } from './demo_types';

/** The demo configuration. */
export class DemoConfigGet extends RestAction<DemoConfigGet.Outcome> {
  static override readonly route: RestRoute = { method: 'GET', path: '/_demo/config' };
  static override readonly profiles: RestProfiles = 'public';
  static override readonly simulated: boolean = false;

  protected override decode(reply: RestReply): DemoConfigGet.Outcome {
    return this.decoded(reply, { config: reply.body as DemoConfig });
  }

  override encode(outcome: DemoConfigGet.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.config };
  }
}

export namespace DemoConfigGet {
  export interface Outcome extends RestOutcome {
    config: DemoConfig;
  }

  export const Errors = {} as const;
}
