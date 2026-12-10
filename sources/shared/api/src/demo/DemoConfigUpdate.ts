/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `PUT /_demo/config` — muda a latência e a taxa de falhas simuladas (os campos ausentes ficam como estão). Pública,
 * sem simulação. Devolve a configuração inteira.
 *
 *   const { config } = await new DemoConfigUpdate().latency(100, 300).run(session);
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestProfiles, RestReply, RestResponse, RestRoute } from '../rest_types';
import { DemoErrors, type DemoConfig, type DemoConfigChanges } from './demo_types';

/** Muda a configuração da demonstração. */
export class DemoConfigUpdate extends RestAction<DemoConfigUpdate.Outcome> {
  static override readonly route: RestRoute = { method: 'PUT', path: '/_demo/config' };
  static override readonly profiles: RestProfiles = 'public';
  static override readonly simulated: boolean = false;

  /** As mudanças (substitui o corpo). */
  fields(fields: DemoConfigUpdate.Fields): this {
    this.body = fields;
    return this;
  }

  /** Latência mínima e máxima, em ms (0 a 10 000). */
  latency(min: number, max: number): this {
    return this.bodyField('latencyMin', min).bodyField('latencyMax', max);
  }

  /** Taxa de falha simulada (0 a 1). */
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
