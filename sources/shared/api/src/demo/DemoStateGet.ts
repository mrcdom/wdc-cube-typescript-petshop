/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `GET /_demo/estado` — a origem da base, a configuração, os registros por coleção e o diário. Pública, sem
 * simulação.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestProfiles, RestReply, RestResponse, RestRoute } from '../rest_types';
import type { DemoState } from './demo_types';

/** O estado da base da demonstração. */
export class DemoStateGet extends RestAction<DemoStateGet.Outcome> {
  static override readonly route: RestRoute = { method: 'GET', path: '/_demo/estado' };
  static override readonly profiles: RestProfiles = 'public';
  static override readonly simulated: boolean = false;

  protected override decode(reply: RestReply): DemoStateGet.Outcome {
    return this.decoded(reply, { state: reply.body as DemoState });
  }

  override encode(outcome: DemoStateGet.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.state };
  }
}

export namespace DemoStateGet {
  export interface Outcome extends RestOutcome {
    state: DemoState;
  }

  export const Errors = {} as const;
}
