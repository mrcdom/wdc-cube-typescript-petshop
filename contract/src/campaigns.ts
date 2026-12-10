/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Campanhas: movidas para `petshop-api` (assunto `campaigns`). Reexportadas aqui enquanto houver assunto não
 * convertido; a prévia do público é especializada com a linha de tutor (`CustomerRow`, ainda daqui).
 */
import type { AudiencePreview as ApiAudiencePreview } from 'petshop-api';
import type { CustomerRow } from './customers';

export { CAMPAIGN_STATUSES } from 'petshop-api';
export type { CampaignDraft, CampaignStatus, CampaignSummary } from 'petshop-api';

/** Prévia do público de um filtro (`POST /campanhas/:id/publico`): o total e uma amostra de tutores. */
export type AudiencePreview = ApiAudiencePreview<CustomerRow>;
