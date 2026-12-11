/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `PUT /campaigns/:id` — grava uma campanha ainda não enviada (os campos ausentes ficam como estão). Só gerentes.
 * Devolve a campanha gravada.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestProfiles, RestReply, RestResponse, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { CampaignErrors, type Campaign, type CampaignDraft, type CampaignStatus } from './campaign_types';

/** Grava uma campanha. */
export class CampaignUpdate extends RestAction<CampaignUpdate.Outcome> {
  static override readonly route: RestRoute = { method: 'PUT', path: '/campaigns/:id' };
  static override readonly profiles: RestProfiles = ['manager'] satisfies Profile[];

  /** A campanha. */
  id(id: number): this {
    this.pathParams['id'] = id;
    return this;
  }

  /** Os campos da campanha; substitui o corpo. */
  fields(fields: CampaignUpdate.Fields): this {
    this.body = fields;
    return this;
  }

  /** Título (até 120 letras). */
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

  /** Situação (ao agendar ou enviar, o público fica fixado). */
  status(status: CampaignStatus): this {
    return this.bodyField('status', status);
  }

  protected override decode(reply: RestReply): CampaignUpdate.Outcome {
    return this.decoded(reply, { campaign: reply.body as Campaign });
  }

  override encode(outcome: CampaignUpdate.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.campaign };
  }
}

export namespace CampaignUpdate {
  export type Fields = Partial<CampaignDraft>;

  export interface Outcome extends RestOutcome {
    campaign: Campaign;
  }

  export const Errors = {
    NotFound: CampaignErrors.NotFound,
    SentReadOnly: CampaignErrors.SentReadOnly,
    Invalid: CampaignErrors.Invalid,
  } as const;
}
