/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Assunto `campaigns` (recurso `/campanhas`): a campanha de e-mail marketing, a linha da lista, a prévia do
 * público, o que se grava e os erros do assunto.
 */
import { restError, RestErrors } from '../rest_types';

/** Situações de uma campanha. */
export const CAMPAIGN_STATUSES = ['rascunho', 'agendada', 'enviada'] as const;
/** Situação de uma campanha. */
export type CampaignStatus = (typeof CAMPAIGN_STATUSES)[number];

/** Campanha de e-mail marketing. */
export interface Campaign {
  id: number;
  title: string;
  html: string;
  bannerId: number | null;
  audienceFilter: string;
  recipientIds: number[];
  status: CampaignStatus;
}

/** Linha da lista. */
export type CampaignSummary = Omit<Campaign, 'recipientIds'> & { recipientCount: number; bannerUrl: string | null };

/**
 * Prévia do público de um filtro (`POST /campanhas/:id/publico`): o total e uma amostra de tutores. A linha da
 * amostra é a da lista de tutores (`CustomerRow`, ainda em `petshop-contract`, que especializa este tipo).
 */
export interface AudiencePreview<Row = object> {
  audienceFilter: string;
  total: number;
  sample: Row[];
}

/** O que se grava de uma campanha. */
export type CampaignDraft = Pick<Campaign, 'title' | 'html' | 'audienceFilter' | 'status' | 'bannerId'>;

/** Erros do assunto (os de validação de campo são o genérico `RestErrors.Validation`). */
export const CampaignErrors = {
  /** A campanha não existe. */
  NotFound: restError(404, 'nao_encontrado', 'campaigns.not_found', 'campanha inexistente'),
  /** Campanha enviada não se altera. */
  SentReadOnly: restError(409, 'conflito', 'campaigns.sent_read_only', 'alterar campanha enviada'),
  /** Campanha enviada não se exclui. */
  SentDelete: restError(409, 'conflito', 'campaigns.sent_delete', 'excluir campanha enviada'),
  /** Campo inválido (título, conteúdo, público, banner, situação): genérico. */
  Invalid: RestErrors.Validation,
} as const;
