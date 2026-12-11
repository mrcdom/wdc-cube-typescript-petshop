/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `PUT /_demo/config` on the server: cada campo na sua faixa (400 `demo.out_of_range`) e a máxima não abaixo da mínima.
 */
import { DemoConfigUpdate } from 'petshop-shared-api';
import { fail, objectBody, type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';

export class DemoConfigUpdateResource extends DemoConfigUpdate {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<DemoConfigUpdate.Outcome> {
    const { demo } = this.deps.server.backend;
    const meta = await demo.state();
    const body = objectBody(this.body);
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
    return this.outcome({ config: { latencyMin, latencyMax, failRate, anchor: meta.anchor, seedVersion: meta.seedVersion } });
  }
}
