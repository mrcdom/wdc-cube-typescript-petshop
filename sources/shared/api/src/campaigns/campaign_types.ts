/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Subject `campaigns` (resource `/campaigns`): the e-mail marketing campaign, the list row, the audience
 * preview, what gets saved and the subject's errors.
 */
import type { CustomerRow } from '../customers/customer_types';
import { restError, RestErrors } from '../rest_error';

/** Statuses of a campaign. */
export const CAMPAIGN_STATUSES = ['draft', 'scheduled', 'sent'] as const;
/** Status of a campaign. */
export type CampaignStatus = (typeof CAMPAIGN_STATUSES)[number];

/** E-mail marketing campaign. */
export interface Campaign {
  id: number;
  title: string;
  html: string;
  bannerId: number | null;
  audienceFilter: string;
  recipientIds: number[];
  status: CampaignStatus;
}

/** List row. */
export type CampaignSummary = Omit<Campaign, 'recipientIds'> & { recipientCount: number; bannerUrl: string | null };

/** Audience preview of a filter (`POST /campaigns/:id/audience`): the total and a sample of customers (the list row). */
export interface AudiencePreview {
  audienceFilter: string;
  total: number;
  sample: CustomerRow[];
}

/** What gets saved of a campaign. */
export type CampaignDraft = Pick<Campaign, 'title' | 'html' | 'audienceFilter' | 'status' | 'bannerId'>;

/** The subject's errors (field validation errors are the generic `RestErrors.Validation`). */
export const CampaignErrors = {
  /** The campaign does not exist. */
  NotFound: restError(404, 'not_found', 'campaigns.not_found', 'campaign does not exist'),
  /** A sent campaign cannot be changed. */
  SentReadOnly: restError(409, 'conflict', 'campaigns.sent_read_only', 'changing a sent campaign'),
  /** A sent campaign cannot be deleted. */
  SentDelete: restError(409, 'conflict', 'campaigns.sent_delete', 'deleting a sent campaign'),
  /** Invalid field (title, content, audience, banner, status): generic. */
  Invalid: RestErrors.Validation,
} as const;
