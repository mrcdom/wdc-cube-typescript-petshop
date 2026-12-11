/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Common reads of the `campaigns` subject, used by more than one Resource: finding the campaign (404), a filter's
 * audience and reading the body to save (422 with the usual messages; 409 if the campaign was already sent).
 */
import { CAMPAIGN_STATUSES, CampaignErrors, type Campaign } from 'petshop-shared-api';
import { CustomerCriteria, fetchAll, PetCriteria } from 'petshop-backend-domain';
import { ProjectionValues } from 'wdc-framework-domain';
import type { PetshopRepo } from 'petshop-backend-domain';
import { badRequest } from '../../http';
import { fail } from '../../rest/resource';
import { inAudience, parseAudience } from 'petshop-backend-domain';
import { sanitizeHtml } from 'petshop-backend-domain/util/text';
import { int, oneOf, str } from '../../validate';
import { campaignFields, campaignOf } from './campaign_rows';

const PV = ProjectionValues.INSTANCE;

/** The campaign's record (one query: the recipients' keys come in the projection); otherwise, 404. */
export async function findCampaign(repo: PetshopRepo, id: number): Promise<Campaign> {
  // the recipients' keys as one flat list (`recipientIds`), not an object per recipient
  // prettier-ignore
  const campaign = await repo.campaigns.fetchById(id, {
    ...campaignFields(),
    recipientIds: [PV.i64],
  });
  if (!campaign) throw fail(CampaignErrors.NotFound, 'notFound.campaign');
  return campaignOf(campaign);
}

/**
 * The ids of the customers in the audience, in table order: the unit, the marketing consent and the situation (as of
 * today) are criteria of the query; the species, a query of the pets.
 */
export async function audienceOf(repo: PetshopRepo, filter: string): Promise<number[]> {
  const audience = parseAudience(filter);
  // prettier-ignore
  const customers = await fetchAll(repo.customers, new CustomerCriteria()
    .on(repo.context.today())
    .unitId().eq(audience.unitId)
    .marketing().eq(audience.marketing ? true : undefined)
    .situation().eq(audience.situation)
    .withProjection({
      id:        PV.i64,
      unit:      { id: PV.i64 },
      marketing: PV.bool,
      ...(audience.situation && { situation: audience.situation }),
    }));
  // pets of the requested species, grouped by customer (inAudience only looks at the species)
  const petsOf = new Map<number, { speciesId?: string }[]>();
  if (audience.species) {
    // prettier-ignore
    const pets = await fetchAll(repo.pets, new PetCriteria()
      .speciesId().eq(audience.species)
      .withProjection({ id: PV.i64, customer: { id: PV.i64 } }));

    for (const p of pets) petsOf.set(p.customer!.id!, [...(petsOf.get(p.customer!.id!) ?? []), { speciesId: audience.species }]);
  }
  return customers
    .filter((c) => inAudience(audience, { unitId: c.unit?.id, marketing: c.marketing }, petsOf.get(c.id!) ?? [], () => c.situation ?? 'active'))
    .map((c) => c.id!);
}

export async function readCampaign(repo: PetshopRepo, body: Record<string, unknown>, current?: Campaign): Promise<Omit<Campaign, 'id'>> {
  const partial = current !== undefined;
  const status = oneOf(body, 'status', CAMPAIGN_STATUSES, { label: 'status', required: false }) ?? current?.status ?? 'draft';
  if (current?.status === 'sent') throw fail(CampaignErrors.SentReadOnly, 'campaigns.sentReadOnly');
  const audienceFilter = str(body, 'audienceFilter', { label: 'audience', required: false, max: 200 }) ?? current?.audienceFilter ?? '';
  const bannerId = body['bannerId'] === null ? null : (int(body, 'bannerId', { label: 'banner', required: false }) ?? current?.bannerId ?? null);
  // when scheduling or sending, the audience gets frozen
  const recipientIds = status === 'draft' ? [] : await audienceOf(repo, audienceFilter);
  return {
    title: str(body, 'title', { label: 'title', max: 120, required: !partial }) ?? current!.title,
    html: body['html'] !== undefined ? sanitizeHtml(str(body, 'html', { label: 'content', required: false, max: 200_000 }) ?? '') : (current?.html ?? ''),
    bannerId,
    audienceFilter,
    recipientIds,
    status,
  };
}
