/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `PUT /_demo/config` — changes the latency and the simulated failure rate (absent fields stay as they are). Public,
 * no simulation. Returns the whole configuration.
 *
 *   const { config } = await new DemoConfigUpdate().latency(100, 300).run(session);
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestProfiles, RestReply, RestResponse, RestRoute } from '../rest_types';
import { DemoErrors, type DemoConfig, type DemoConfigChanges } from './demo_types';

/** Changes the demo configuration. */
export class DemoConfigUpdate extends RestAction<DemoConfigUpdate.Outcome> {
  static override readonly route: RestRoute = { method: 'PUT', path: '/_demo/config' };
  static override readonly profiles: RestProfiles = 'public';
  static override readonly simulated: boolean = false;

  /** The changes (replaces the body). */
  fields(fields: DemoConfigUpdate.Fields): this {
    this.body = fields;
    return this;
  }

  /** Minimum and maximum latency, in ms (0 to 10,000). */
  latency(min: number, max: number): this {
    return this.bodyField('latencyMin', min).bodyField('latencyMax', max);
  }

  /** Simulated failure rate (0 to 1). */
  failRate(rate: number): this {
    return this.bodyField('failRate', rate);
  }

  protected override decode(reply: RestReply): DemoConfigUpdate.Outcome {
    return this.decoded(reply, { config: reply.body as DemoConfig });
  }

  override encode(outcome: DemoConfigUpdate.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.config };
  }
}

export namespace DemoConfigUpdate {
  export type Fields = DemoConfigChanges;

  export interface Outcome extends RestOutcome {
    config: DemoConfig;
  }

  export const Errors = { OutOfRange: DemoErrors.OutOfRange, LatencyInverted: DemoErrors.LatencyInverted } as const;
}
