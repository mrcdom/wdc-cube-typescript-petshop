/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { Table } from 'wdc-persistence-sql';

/** The `campaign_recipients` child table (owned by the campaign). */
export class EnCampaignRecipient extends Table {
  static readonly EN_CAMPAIGN_RECIPIENT = new EnCampaignRecipient();

  constructor(alias?: string) {
    super('campaign_recipients', alias);
  }

  readonly CAMPAIGN_ID = this.column<number>('campaign_id', { primaryKey: true });
  readonly POS = this.column<number>('pos', { primaryKey: true });
  readonly CUSTOMER_ID = this.column<number>('customer_id');
}

/** The table, without alias (writes). */
export const EN_CAMPAIGN_RECIPIENT = EnCampaignRecipient.EN_CAMPAIGN_RECIPIENT;
