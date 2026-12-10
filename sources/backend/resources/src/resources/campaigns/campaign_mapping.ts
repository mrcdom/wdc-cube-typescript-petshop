/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Leituras comuns do assunto `campaigns`, usadas por mais de um Resource: achar a campanha (404), o público de um
 * filtro e a leitura do corpo de gravação (422 com as mensagens de sempre; 409 se a campanha já foi enviada).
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

/** A campanha; senão, 404. */
export async function findCampaign(data: PetshopData, id: number): Promise<Campaign> {
  const campaign = await data.campaigns.fetchById(id);
  if (!campaign) throw fail(CampaignErrors.NotFound, 'notFound.campaign');
  return campaign;
}

/** Tutores do público do filtro. */
export async function audienceOf(data: PetshopData, filter: string): Promise<Customer[]> {
  const audience = parseAudience(filter);
  const today = data.context.today();
  const criteria = new CustomerCriteria();
  if (audience.unitId !== undefined) criteria.unitId().eq(audience.unitId);
  if (audience.marketing) criteria.marketing().eq(true);
  const customers = await data.customers.list(criteria);
  // pets da espécie pedida, agrupados por tutor (inAudience só olha a espécie)
  const pets = audience.species ? await data.pets.list(new PetCriteria().speciesId().eq(audience.species)) : [];
  const petsOf = new Map<number, Pet[]>();
  for (const p of pets) petsOf.set(p.customerId, [...(petsOf.get(p.customerId) ?? []), p]);
  const result: Customer[] = [];
  for (const c of customers) {
    // a situação é calculada (não é coluna): avaliada em JS, só quando o filtro a pede
    const situation = audience.situation ? await situationOf(data, c, today) : 'ativo';
    if (inAudience(audience, c, petsOf.get(c.id) ?? [], () => situation)) result.push(c);
  }
  return result;
}

/** O que se grava da campanha (inclusão sem `current`; alteração com a campanha de agora). */
export async function readCampaign(data: PetshopData, body: Record<string, unknown>, current?: Campaign): Promise<Omit<Campaign, 'id'>> {
  const partial = current !== undefined;
  const status = oneOf(body, 'status', CAMPAIGN_STATUSES, { label: 'Situação', required: false }) ?? current?.status ?? 'rascunho';
  if (current?.status === 'enviada') throw fail(CampaignErrors.SentReadOnly, 'campaigns.sentReadOnly');
  const audienceFilter = str(body, 'audienceFilter', { label: 'Público', required: false, max: 200 }) ?? current?.audienceFilter ?? '';
  const bannerId = body['bannerId'] === null ? null : (int(body, 'bannerId', { label: 'Banner', required: false }) ?? current?.bannerId ?? null);
  // ao agendar ou enviar, o público fica fixado
  const recipientIds = status === 'rascunho' ? [] : (await audienceOf(data, audienceFilter)).map((c) => c.id);
  return {
    title: str(body, 'title', { label: 'Título', max: 120, required: !partial }) ?? current!.title,
    html: body['html'] !== undefined ? sanitizeHtml(str(body, 'html', { label: 'Conteúdo', required: false, max: 200_000 }) ?? '') : (current?.html ?? ''),
    bannerId,
    audienceFilter,
    recipientIds,
    status,
  };
}

