/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Assunto `campaigns` no servidor: os Resources de campanhas (a tabela que o roteador do worker usa).
 */
import type { ResourceClass } from '../../rest/resource';
import { CampaignAudienceResource } from './CampaignAudienceResource';
import { CampaignCreateResource } from './CampaignCreateResource';
import { CampaignDeleteResource } from './CampaignDeleteResource';
import { CampaignGetResource } from './CampaignGetResource';
import { CampaignQueryResource } from './CampaignQueryResource';
import { CampaignUpdateResource } from './CampaignUpdateResource';

export { CampaignAudienceResource, CampaignCreateResource, CampaignDeleteResource, CampaignGetResource, CampaignQueryResource, CampaignUpdateResource };

/** Os Resources do assunto, na ordem de busca do roteador. */
export const CAMPAIGN_RESOURCES: readonly ResourceClass[] = [
  CampaignQueryResource,
  CampaignGetResource,
  CampaignCreateResource,
  CampaignUpdateResource,
  CampaignDeleteResource,
  CampaignAudienceResource,
];
