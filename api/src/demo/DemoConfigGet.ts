/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `GET /_demo/config` — latência, falhas simuladas e a origem da base. Pública, sem simulação.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestProfiles, RestReply, RestResponse, RestRoute } from '../rest_types';
import type { DemoConfig } from './demo_types';

/** A configuração da demonstração. */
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
