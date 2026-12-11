/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `POST /campaigns/:id/audience` — o público de um filtro (o total e uma amostra de até 50 tutores), calculado no
 * servidor. Sem filtro, vale o da campanha.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestReply, RestResponse, RestRoute } from '../rest_types';
import { CampaignErrors, type AudiencePreview } from './campaign_types';

/** A prévia do público. */
export class CampaignAudience extends RestAction<CampaignAudience.Outcome> {
  static override readonly route: RestRoute = { method: 'POST', path: '/campaigns/:id/audience' };

  /** A campanha. */
  id(id: number): this {
    this.pathParams['id'] = id;
    return this;
  }

  /** O corpo do pedido; substitui o corpo. */
  fields(fields: CampaignAudience.Fields): this {
    this.body = fields;
    return this;
  }

  /** O filtro a avaliar (ausente: o da campanha). */
  audienceFilter(filter: string): this {
    return this.bodyField('audienceFilter', filter);
  }

  protected override decode(reply: RestReply): CampaignAudience.Outcome {
    return this.decoded(reply, { preview: reply.body as AudiencePreview });
  }

  override encode(outcome: CampaignAudience.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.preview };
  }
}

export namespace CampaignAudience {
  export interface Fields {
    audienceFilter?: string;
  }

  export interface Outcome extends RestOutcome {
    preview: AudiencePreview;
  }

  export const Errors = {
    NotFound: CampaignErrors.NotFound,
  } as const;
}
