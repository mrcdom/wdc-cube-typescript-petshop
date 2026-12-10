/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Campanhas de e-mail marketing e a prévia do público — área E (fase 7).
 */
import type { Campaign, Customer, Pet } from 'petshop-contract';
import { conflict, created, notFound } from '../http';
import { CampaignCriteria, CustomerCriteria, PetCriteria } from '../data/criteria';
import { bodyOf, idParam, queryChoice, type Ctx, type Route } from '../route';
import { inAudience, parseAudience } from '../seed/campaigns';
import { sanitizeHtml } from '../util/text';
import { int, oneOf, str } from '../validate';
import { customerRow, situationOf } from './shared-data';

const STATUSES = ['rascunho', 'agendada', 'enviada'] as const;
const WRITERS = ['gerente'] as const;

async function getCampaign(ctx: Ctx): Promise<Campaign> {
  const campaign = await ctx.data.campaigns.fetchById(idParam(ctx));
  if (!campaign) throw notFound('campaign');
  return campaign;
}

/** Tutores do público do filtro. */
async function audienceOf(ctx: Ctx, filter: string): Promise<Customer[]> {
  const audience = parseAudience(filter);
  const today = ctx.data.context.today();
  const criteria = new CustomerCriteria();
  if (audience.unitId !== undefined) criteria.unitId().eq(audience.unitId);
  if (audience.marketing) criteria.marketing().eq(true);
  const customers = await ctx.data.customers.list(criteria);
  // pets da espécie pedida, agrupados por tutor (inAudience só olha a espécie)
  const pets = audience.species ? await ctx.data.pets.list(new PetCriteria().speciesId().eq(audience.species)) : [];
  const petsOf = new Map<number, Pet[]>();
  for (const p of pets) petsOf.set(p.customerId, [...(petsOf.get(p.customerId) ?? []), p]);
  const result: Customer[] = [];
  for (const c of customers) {
    // a situação é calculada (não é coluna): avaliada em JS, só quando o filtro a pede
    const situation = audience.situation ? await situationOf(ctx.data, c, today) : 'ativo';
    if (inAudience(audience, c, petsOf.get(c.id) ?? [], () => situation)) result.push(c);
  }
  return result;
}

async function readCampaign(ctx: Ctx, body: Record<string, unknown>, current?: Campaign): Promise<Omit<Campaign, 'id'>> {
  const partial = current !== undefined;
  const status = oneOf(body, 'status', STATUSES, { label: 'Situação', required: false }) ?? current?.status ?? 'rascunho';
  if (current?.status === 'enviada') throw conflict('campaigns.sentReadOnly');
  const audienceFilter = str(body, 'audienceFilter', { label: 'Público', required: false, max: 200 }) ?? current?.audienceFilter ?? '';
  const bannerId = body['bannerId'] === null ? null : (int(body, 'bannerId', { label: 'Banner', required: false }) ?? current?.bannerId ?? null);
  // ao agendar ou enviar, o público fica fixado
  const recipientIds = status === 'rascunho' ? [] : (await audienceOf(ctx, audienceFilter)).map((c) => c.id);
  return {
    title: str(body, 'title', { label: 'Título', max: 120, required: !partial }) ?? current!.title,
    html: body['html'] !== undefined ? sanitizeHtml(str(body, 'html', { label: 'Conteúdo', required: false, max: 200_000 }) ?? '') : (current?.html ?? ''),
    bannerId,
    audienceFilter,
    recipientIds,
    status,
  };
}

export const campaignRoutes: Route[] = [
  {
    method: 'GET',
    path: '/campanhas',
    async run(ctx) {
      const status = queryChoice(ctx, 'situacao', STATUSES);
      const criteria = new CampaignCriteria();
      if (status) criteria.status().eq(status);
      return (await ctx.data.campaigns.list(criteria)).map(({ recipientIds, ...c }) => ({ ...c, recipientCount: recipientIds.length, bannerUrl: c.bannerId ? `img/banner/${c.bannerId}.svg` : null }));
    },
  },
  { method: 'GET', path: '/campanhas/:id', run: (ctx) => getCampaign(ctx) },
  {
    method: 'POST',
    path: '/campanhas',
    profiles: WRITERS,
    async run(ctx) {
      return created(await ctx.data.campaigns.create(await readCampaign(ctx, await bodyOf(ctx))));
    },
  },
  {
    method: 'PUT',
    path: '/campanhas/:id',
    profiles: WRITERS,
    async run(ctx) {
      const current = await getCampaign(ctx);
      return ctx.data.campaigns.save({ ...current, ...(await readCampaign(ctx, await bodyOf(ctx), current)) });
    },
  },
  {
    method: 'DELETE',
    path: '/campanhas/:id',
    profiles: WRITERS,
    async run(ctx) {
      const campaign = await getCampaign(ctx);
      if (campaign.status === 'enviada') throw conflict('campaigns.sentDelete');
      await ctx.data.campaigns.delete(new CampaignCriteria().campaignId().eq(campaign.id));
      return undefined;
    },
  },
  {
    method: 'POST',
    path: '/campanhas/:id/publico',
    async run(ctx) {
      const campaign = await getCampaign(ctx);
      const body = await bodyOf(ctx).catch(() => ({}) as Record<string, unknown>);
      const filter = typeof body['audienceFilter'] === 'string' ? body['audienceFilter'] : campaign.audienceFilter;
      const list = await audienceOf(ctx, filter);
      const today = ctx.data.context.today();
      const sample = await Promise.all(list.slice(0, 50).map((c) => customerRow(ctx.data, c, today)));
      return { audienceFilter: filter, total: list.length, sample };
    },
  },
];
