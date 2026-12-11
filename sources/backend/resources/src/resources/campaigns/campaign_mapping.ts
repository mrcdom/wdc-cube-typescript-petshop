/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Common reads of the `campaigns` subject, used by more than one Resource: finding the campaign (404), a filter's
 * audience and reading the body to save (422 with the usual messages; 409 if the campaign was already sent).
 */
import { CAMPAIGN_STATUSES, CampaignErrors, type Campaign } from 'petshop-shared-api';
import type { Customer, Pet } from 'petshop-shared-api';
import { CustomerCriteria, PetCriteria } from 'petshop-backend-domain';
import type { PetshopData } from 'petshop-backend-domain';
import { badRequest } from '../../http';
import { fail } from '../../rest/resource';
import { inAudience, parseAudience } from 'petshop-backend-domain/seed/campaigns';
import { sanitizeHtml } from 'petshop-backend-domain/util/text';
import { int, oneOf, str } from '../../validate';
import { situationOf } from '../shared-data';

/** The campaign; otherwise, 404. */
export async function findCampaign(data: PetshopData, id: number): Promise<Campaign> {
  const campaign = await data.campaigns.fetchById(id);
  if (!campaign) throw fail(CampaignErrors.NotFound, 'notFound.campaign');
  return campaign;
}

/** Customers in the filter's audience. */
export async function audienceOf(data: PetshopData, filter: string): Promise<Customer[]> {
  const audience = parseAudience(filter);
  const today = data.context.today();
  const criteria = new CustomerCriteria();
  if (audience.unitId !== undefined) criteria.unitId().eq(audience.unitId);
  if (audience.marketing) criteria.marketing().eq(true);
  const customers = await data.customers.list(criteria);
  // pets of the requested species, grouped by customer (inAudience only looks at the species)
  const pets = audience.species ? await data.pets.list(new PetCriteria().speciesId().eq(audience.species)) : [];
  const petsOf = new Map<number, Pet[]>();
  for (const p of pets) petsOf.set(p.customerId, [...(petsOf.get(p.customerId) ?? []), p]);
  const result: Customer[] = [];
  for (const c of customers) {
    // the situation is computed (it is not a column): evaluated in JS, only when the filter asks for it
    const situation = audience.situation ? await situationOf(data, c, today) : 'active';
    if (inAudience(audience, c, petsOf.get(c.id) ?? [], () => situation)) result.push(c);
  }
  return result;
}

/** What gets saved from the campaign (creation without `current`; update with the current campaign). */
export async function readCampaign(data: PetshopData, body: Record<string, unknown>, current?: Campaign): Promise<Omit<Campaign, 'id'>> {
  const partial = current !== undefined;
  const status = oneOf(body, 'status', CAMPAIGN_STATUSES, { label: 'status', required: false }) ?? current?.status ?? 'draft';
  if (current?.status === 'sent') throw fail(CampaignErrors.SentReadOnly, 'campaigns.sentReadOnly');
  const audienceFilter = str(body, 'audienceFilter', { label: 'audience', required: false, max: 200 }) ?? current?.audienceFilter ?? '';
  const bannerId = body['bannerId'] === null ? null : (int(body, 'bannerId', { label: 'banner', required: false }) ?? current?.bannerId ?? null);
  // when scheduling or sending, the audience gets frozen
  const recipientIds = status === 'draft' ? [] : (await audienceOf(data, audienceFilter)).map((c) => c.id);
  return {
    title: str(body, 'title', { label: 'title', max: 120, required: !partial }) ?? current!.title,
    html: body['html'] !== undefined ? sanitizeHtml(str(body, 'html', { label: 'content', required: false, max: 200_000 }) ?? '') : (current?.html ?? ''),
    bannerId,
    audienceFilter,
    recipientIds,
    status,
  };
}
