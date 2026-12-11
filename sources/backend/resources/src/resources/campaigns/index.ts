/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The `campaigns` subject on the server: the campaign Resources (the table the worker router uses).
 */
import type { ResourceClass } from '../../rest/resource';
import { CampaignAudienceResource } from './CampaignAudienceResource';
import { CampaignCreateResource } from './CampaignCreateResource';
import { CampaignDeleteResource } from './CampaignDeleteResource';
import { CampaignGetResource } from './CampaignGetResource';
import { CampaignQueryResource } from './CampaignQueryResource';
import { CampaignUpdateResource } from './CampaignUpdateResource';

export { CampaignAudienceResource, CampaignCreateResource, CampaignDeleteResource, CampaignGetResource, CampaignQueryResource, CampaignUpdateResource };

/** The subject's Resources, in the router's lookup order. */
export const CAMPAIGN_RESOURCES: readonly ResourceClass[] = [
  CampaignQueryResource,
  CampaignGetResource,
  CampaignCreateResource,
  CampaignUpdateResource,
  CampaignDeleteResource,
  CampaignAudienceResource,
];
