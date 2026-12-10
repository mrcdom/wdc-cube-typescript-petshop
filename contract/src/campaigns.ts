/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Recurso `/campanhas`: lista, ficha, gravação e a prévia do público.
 */
import type { CustomerRow } from './customers';
import type { Campaign } from './model';

/** Situações de uma campanha. */
export const CAMPAIGN_STATUSES = ['rascunho', 'agendada', 'enviada'] as const;
/** Situação de uma campanha. */
export type CampaignStatus = (typeof CAMPAIGN_STATUSES)[number];

/** Linha da lista. */
export type CampaignSummary = Omit<Campaign, 'recipientIds'> & { recipientCount: number; bannerUrl: string | null };

/** Prévia do público de um filtro (`POST /campanhas/:id/publico`): o total e uma amostra de tutores. */
export interface AudiencePreview {
  audienceFilter: string;
  total: number;
  sample: CustomerRow[];
}

/** O que se grava de uma campanha. */
export type CampaignDraft = Pick<Campaign, 'title' | 'html' | 'audienceFilter' | 'status' | 'bannerId'>;
