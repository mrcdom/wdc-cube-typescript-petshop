/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `POST /campanhas` — cria uma campanha (sem situação: rascunho; ao agendar ou enviar, o público fica fixado). Só
 * gerentes. 201 com a campanha criada.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestProfiles, RestReply, RestResponse, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { CampaignErrors, type Campaign, type CampaignDraft, type CampaignStatus } from './campaign_types';

/** Cria uma campanha. */
export class CampaignCreate extends RestAction<CampaignCreate.Outcome> {
  static override readonly route: RestRoute = { method: 'POST', path: '/campanhas' };
  static override readonly profiles: RestProfiles = ['gerente'] satisfies Profile[];

  /** Os campos da campanha; substitui o corpo. */
  fields(fields: CampaignCreate.Fields): this {
    this.body = fields;
    return this;
  }

  /** Título (até 120 letras; obrigatório). */
  title(title: string): this {
    return this.bodyField('title', title);
  }

  /** Conteúdo HTML (higienizado no servidor). */
  html(html: string): this {
    return this.bodyField('html', html);
  }

  /** Filtro do público. */
  audienceFilter(filter: string): this {
    return this.bodyField('audienceFilter', filter);
  }

  /** Banner (`null`: sem banner). */
  bannerId(id: number | null): this {
    return this.bodyField('bannerId', id);
  }

  /** Situação. */
  status(status: CampaignStatus): this {
    return this.bodyField('status', status);
  }

  protected override decode(reply: RestReply): CampaignCreate.Outcome {
    return this.decoded(reply, { campaign: reply.body as Campaign });
  }

  override encode(outcome: CampaignCreate.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.campaign };
  }
}

export namespace CampaignCreate {
  /** O corpo do pedido (`title` obrigatório). */
  export type Fields = Partial<CampaignDraft>;

  export interface Outcome extends RestOutcome {
    campaign: Campaign;
  }

  export const Errors = {
    Invalid: CampaignErrors.Invalid,
  } as const;
}
