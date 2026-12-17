/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `PUT /_demo/config` on the server: each field within its range (400 `demo.out_of_range`) and the maximum not below the minimum.
 */
import { DemoConfigUpdate } from 'petshop-shared-api';
import { fail } from '../../rest/resource';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';
import { received } from '../../validate';

export class DemoConfigUpdateImpl extends ApiImpl<DemoConfigUpdate> {
  constructor() {
    super(DemoConfigUpdate);
  }

  async execute(action: DemoConfigUpdate, session: ServerSession): Promise<DemoConfigUpdate.Outcome> {
    const { demo } = session.server.backend;
    const meta = await demo.state();
    const body = received(action.fields);
    const num = (field: string, min: number, max: number, fallback: number) => {
      const value = body[field];
      if (value === undefined) return fallback;
      if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max)
        throw fail(DemoConfigUpdate.Errors.OutOfRange, 'demo.range', { field, min, max });
      return value;
    };
    const latencyMin = Math.round(num('latencyMin', 0, 10_000, meta.config.latencyMin));
    const latencyMax = Math.round(num('latencyMax', 0, 10_000, meta.config.latencyMax));
    if (latencyMax < latencyMin) throw fail(DemoConfigUpdate.Errors.LatencyInverted, 'demo.latency');
    const failRate = num('failRate', 0, 1, meta.config.failRate);
    await demo.setConfig({ latencyMin, latencyMax, failRate });
    return action.outcome({ config: { latencyMin, latencyMax, failRate, anchor: meta.anchor, seedVersion: meta.seedVersion } });
  }
}
