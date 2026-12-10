/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 */
import type { CampaignStatus } from 'petshop-shared-api';
import { PetshopCriteria } from '../petshop_criteria';

export class CampaignCriteria extends PetshopCriteria {
  readonly #campaignId = this.comparable<number>('campaignId');
  readonly #status = this.comparable<CampaignStatus>('status');
  readonly #bannerId = this.comparable<number>('bannerId');
  campaignId() {
    return this.#campaignId;
  }
  status() {
    return this.#status;
  }
  bannerId() {
    return this.#bannerId;
  }
}
