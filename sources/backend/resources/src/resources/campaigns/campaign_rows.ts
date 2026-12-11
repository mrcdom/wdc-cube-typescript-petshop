/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The campaign as the API sees it: the projections the resources fetch with, and the bean → DTO conversion (the
 * record, `Campaign`, with the recipients' ids; the list row, `CampaignSummary`, with the recipient count, which is a
 * field of the projection: the list does not read the recipients).
 */
import type { Campaign as CampaignDto, CampaignSummary } from 'petshop-shared-api';
import { Campaign } from 'petshop-backend-domain';
import { ProjectionValues } from 'wdc-framework-domain';

const PV = ProjectionValues.INSTANCE;

/** The fields of both the record and the row: the scalars and the banner's key. */
function campaignFields(): Campaign {
  return { id: PV.i64, title: PV.str, html: PV.str, banner: { id: PV.i64 }, audienceFilter: PV.str, status: 'draft' };
}

/** The record's fields, with the recipients' customers (keys): what the API's `Campaign` has; the writes' projection. */
export function campaignRecordProjection(): Campaign {
  return { ...campaignFields(), recipients: PV.singletonList({ customer: { id: PV.i64 } }) };
}

/** The record to read: the recipients' keys as one flat list (`recipientIds`), not an object per recipient. */
export function campaignReadProjection(): Campaign {
  return { ...campaignFields(), recipientIds: [PV.i64] };
}

/** The list row: the record's scalars and the recipient count. */
export function campaignSummaryProjection(): Campaign {
  return { ...campaignFields(), recipientCount: PV.i32 };
}

/** The banner's URL (the drawing by the banner id). */
export function bannerUrlOf(bannerId: number | null | undefined): string | null {
  return bannerId ? `img/banner/${bannerId}.svg` : null;
}

/** The API's record of a campaign bean (fetched with `campaignReadProjection`, or built for a write). */
export function campaignOf(campaign: Campaign): CampaignDto {
  return {
    id: campaign.id!,
    title: campaign.title ?? '',
    html: campaign.html ?? '',
    bannerId: campaign.banner?.id ?? null,
    audienceFilter: campaign.audienceFilter ?? '',
    recipientIds: campaign.recipientIds ?? (campaign.recipients ?? []).map((r) => r.customer!.id!),
    status: campaign.status ?? 'draft',
  };
}

/** The API's list row of a campaign bean (fetched with `campaignSummaryProjection`). */
export function campaignSummaryOf(campaign: Campaign): CampaignSummary {
  const bannerId = campaign.banner?.id ?? null;
  return {
    id: campaign.id!,
    title: campaign.title ?? '',
    html: campaign.html ?? '',
    bannerId,
    audienceFilter: campaign.audienceFilter ?? '',
    status: campaign.status ?? 'draft',
    recipientCount: campaign.recipientCount ?? 0,
    bannerUrl: bannerUrlOf(bannerId),
  };
}

/** A campaign bean from the API's record (for the writes); a `null` banner clears the reference (`{}`). */
export function campaignBeanOf(campaign: Omit<CampaignDto, 'id'> & { id?: number }): Campaign {
  const bean = new Campaign();
  if (campaign.id !== undefined) bean.id = campaign.id;
  bean.title = campaign.title;
  bean.html = campaign.html;
  bean.banner = campaign.bannerId === null ? {} : { id: campaign.bannerId };
  bean.audienceFilter = campaign.audienceFilter;
  bean.recipients = campaign.recipientIds.map((id) => ({ customer: { id } }));
  bean.status = campaign.status;
  return bean;
}
