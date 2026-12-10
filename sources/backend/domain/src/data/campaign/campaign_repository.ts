/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 */
import type { Campaign } from 'petshop-shared-api';
import type { CampaignCriteria } from './campaign_criteria';
import type { SequencedRepository } from '../sequenced_repository';

export type CampaignRepository = SequencedRepository<Campaign, CampaignCriteria>;
