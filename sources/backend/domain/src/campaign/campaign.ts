/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { CampaignStatus } from 'petshop-shared-api';
import type { FileRecord } from '../file_record/file_record';
import type { CampaignRecipient } from './campaign_recipient';

/**
 * A marketing campaign.
 *
 * A bean of the framework pattern: every field optional. In a fetch, the fields the projection asked for are
 * filled; in a projection, a field with a value (`ProjectionValues`) is asked for. A relation is a nested bean
 * (the foreign key is its `id`) or a list of beans.
 */
export class Campaign {
  declare id?: number;
  /** Translatable. */
  declare title?: string;
  /** Translatable. */
  declare html?: string;
  declare banner?: FileRecord;
  declare audienceFilter?: string;
  /** Frozen when scheduled or sent, in order (child table `campaign_recipients`). */
  declare recipients?: CampaignRecipient[];
  /** Derived, read-only: how many recipients (the size of `recipients`, without reading them). */
  declare recipientCount?: number;
  /**
   * Derived, read-only: the recipients' customer keys, in order (what `recipients[].customer.id` holds, read as one
   * flat list: cheaper than an object per recipient for the record). The writes go through `recipients`.
   */
  declare recipientIds?: number[];
  declare status?: CampaignStatus;
}
