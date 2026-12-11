/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { Campaign } from './campaign';
import type { Customer } from '../customer/customer';

/**
 * A recipient of a campaign (child of `Campaign`, owned).
 *
 * A bean of the framework pattern: every field optional. In a fetch, the fields the projection asked for are
 * filled; in a projection, a field with a value (`ProjectionValues`) is asked for. A relation is a nested bean
 * (the foreign key is its `id`) or a list of beans.
 */
export class CampaignRecipient {
  declare campaign?: Campaign;
  /** Position in the list, from 1. */
  declare position?: number;
  declare customer?: Customer;
}
