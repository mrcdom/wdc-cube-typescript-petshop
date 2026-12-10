/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Recurso `/campanhas`: lista, ficha, gravação e a prévia do público.
 */
import type { AudiencePreview, Campaign, CampaignDraft, CampaignStatus, CampaignSummary } from 'petshop-contract';
import { HttpClient } from '../../../../infra/index';

export { CAMPAIGN_STATUSES } from 'petshop-contract';
export type { AudiencePreview, CampaignDraft, CampaignStatus, CampaignSummary };

/** Tutor da amostra do público. */
export type AudienceSample = AudiencePreview['sample'][number];

/** Acesso às campanhas. */
export class CampaignsApi {
  /** A instância usada pelos presenters (os testes a espionam). */
  static readonly INSTANCE = new CampaignsApi();

  /** As campanhas (todas, ou só as da situação). */
  async list(status?: CampaignStatus): Promise<CampaignSummary[]> {
    return HttpClient.INSTANCE.request<CampaignSummary[]>('GET', status ? `/campanhas?situacao=${status}` : '/campanhas');
  }

  /** Uma campanha. */
  async get(id: number): Promise<Campaign> {
    return HttpClient.INSTANCE.request<Campaign>('GET', `/campanhas/${id}`);
  }

  /** Cria (sem id) ou grava a campanha. */
  async save(id: number | undefined, draft: CampaignDraft): Promise<Campaign> {
    return id === undefined
      ? HttpClient.INSTANCE.request<Campaign>('POST', '/campanhas', draft)
      : HttpClient.INSTANCE.request<Campaign>('PUT', `/campanhas/${id}`, draft);
  }

  /** Exclui a campanha. */
  async remove(id: number): Promise<void> {
    await HttpClient.INSTANCE.request<void>('DELETE', `/campanhas/${id}`);
  }

  /** O público do filtro (total e amostra), calculado no servidor. */
  async audience(id: number, audienceFilter: string): Promise<AudiencePreview> {
    return HttpClient.INSTANCE.request<AudiencePreview>('POST', `/campanhas/${id}/publico`, { audienceFilter });
  }
}
