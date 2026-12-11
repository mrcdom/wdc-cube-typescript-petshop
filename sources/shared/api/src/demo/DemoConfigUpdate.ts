/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `PUT /_demo/config` — changes the latency and the simulated failure rate (absent fields stay as they are). Public,
 * no simulation. Returns the whole configuration.
 *
 *   const { config } = await new DemoConfigUpdate({ fields: { latencyMin: 100, latencyMax: 300 } }).run(session);
 */
import { RestAction } from '../rest_action';
import { body } from '../rest_fields';
import { Reply } from '../rest_reply';
import { object } from '../codecs/index';
import type { RestOutcome, RestProfiles, RestRoute } from '../rest_types';
import { DemoErrors, type DemoConfig, type DemoConfigChanges } from './demo_types';

/** Changes the demo configuration. */
export class DemoConfigUpdate extends RestAction<DemoConfigUpdate.Outcome, DemoConfigUpdate> {
  static override readonly route: RestRoute = { method: 'PUT', path: '/_demo/config' };
  static override readonly profiles: RestProfiles = 'public';
  static override readonly simulated: boolean = false;
  static override readonly reply: Reply<DemoConfigUpdate.Outcome> = Reply.body('config');

  // prettier-ignore
  /** The changes: latency (ms, 0 to 10,000) and failure rate (0 to 1). */
  @body(object) fields!: DemoConfigUpdate.Fields;
}

export namespace DemoConfigUpdate {
  export type Fields = DemoConfigChanges;

  export interface Outcome extends RestOutcome {
    config: DemoConfig;
  }

  export const Errors = { OutOfRange: DemoErrors.OutOfRange, LatencyInverted: DemoErrors.LatencyInverted } as const;
}
