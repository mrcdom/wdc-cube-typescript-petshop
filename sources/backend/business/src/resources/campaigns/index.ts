/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The `campaigns` subject on the server: the implementations of the campaign actions (the listeners installed at the
 * server's boot, and the routes the worker's router uses).
 */
import type { ApiImpl } from '../../rest/api-impl';
import { CampaignAudienceImpl } from './CampaignAudienceImpl';
import { CampaignCreateImpl } from './CampaignCreateImpl';
import { CampaignDeleteImpl } from './CampaignDeleteImpl';
import { CampaignGetImpl } from './CampaignGetImpl';
import { CampaignQueryImpl } from './CampaignQueryImpl';
import { CampaignUpdateImpl } from './CampaignUpdateImpl';

export { CampaignAudienceImpl, CampaignCreateImpl, CampaignDeleteImpl, CampaignGetImpl, CampaignQueryImpl, CampaignUpdateImpl };

/** The subject's implementations, in the router's lookup order. */
export const CAMPAIGN_API: readonly ApiImpl[] = [
  new CampaignQueryImpl(),
  new CampaignGetImpl(),
  new CampaignCreateImpl(),
  new CampaignUpdateImpl(),
  new CampaignDeleteImpl(),
  new CampaignAudienceImpl(),
];
