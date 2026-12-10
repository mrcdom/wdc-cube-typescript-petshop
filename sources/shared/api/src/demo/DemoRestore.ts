/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `POST /_demo/restaurar` — a base volta à gerada pela semente (as tarefas em andamento somem). Pública, sem
 * simulação.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestProfiles, RestReply, RestResponse, RestRoute } from '../rest_types';
import type { DemoRestored } from './demo_types';

/** Restaura a base da demonstração. */
export class DemoRestore extends RestAction<DemoRestore.Outcome> {
  static override readonly route: RestRoute = { method: 'POST', path: '/_demo/restaurar' };
  static override readonly profiles: RestProfiles = 'public';
  static override readonly simulated: boolean = false;

  protected override decode(reply: RestReply): DemoRestore.Outcome {
    return this.decoded(reply, { restored: reply.body as DemoRestored });
  }

  override encode(outcome: DemoRestore.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.restored };
  }
}

export namespace DemoRestore {
  export interface Outcome extends RestOutcome {
    restored: DemoRestored;
  }

  export const Errors = {} as const;
}
