/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Campanhas de e-mail marketing e a prévia do público — área E (fase 7).
 */
import type { Campaign, Customer } from 'petshop-presentation/domain';
import { conflict, created, notFound } from '../http';
import { bodyOf, idParam, queryChoice, type Ctx, type Route } from '../route';
import { inAudience, parseAudience } from '../seed/campaigns';
import { sanitizeHtml } from '../util/text';
import { int, oneOf, str } from '../validate';
import { customerRow, situationOf } from './shared';

const STATUSES = ['rascunho', 'agendada', 'enviada'] as const;
const WRITERS = ['gerente'] as const;

function getCampaign(ctx: Ctx): Campaign {
  const campaign = ctx.db.c('campanhas').get(idParam(ctx));
  if (!campaign) throw notFound('Campanha');
  return campaign;
}

/** Tutores do público do filtro. */
function audienceOf(ctx: Ctx, filter: string): Customer[] {
  const audience = parseAudience(filter);
  const today = ctx.server.now().slice(0, 10);
  return ctx.db
    .c('tutores')
    .all()
    .filter((c) => inAudience(audience, c, ctx.db.c('pets').by('customerId', c.id), () => situationOf(ctx.db, c, today)));
}

function readCampaign(ctx: Ctx, body: Record<string, unknown>, current?: Campaign): Omit<Campaign, 'id'> {
  const partial = current !== undefined;
  const status = oneOf(body, 'status', STATUSES, { label: 'Situação', required: false }) ?? current?.status ?? 'rascunho';
  if (current?.status === 'enviada') throw conflict('Campanha enviada não pode ser alterada.');
  const audienceFilter = str(body, 'audienceFilter', { label: 'Público', required: false, max: 200 }) ?? current?.audienceFilter ?? '';
  const bannerId = body['bannerId'] === null ? null : (int(body, 'bannerId', { label: 'Banner', required: false }) ?? current?.bannerId ?? null);
  return {
    title: str(body, 'title', { label: 'Título', max: 120, required: !partial }) ?? current!.title,
    html: body['html'] !== undefined ? sanitizeHtml(str(body, 'html', { label: 'Conteúdo', required: false, max: 200_000 }) ?? '') : (current?.html ?? ''),
    bannerId,
    audienceFilter,
    // ao agendar ou enviar, o público fica fixado
    recipientIds: status === 'rascunho' ? [] : audienceOf(ctx, audienceFilter).map((c) => c.id),
    status,
  };
}

export const campaignRoutes: Route[] = [
  {
    method: 'GET',
    path: '/campanhas',
    run(ctx) {
      const status = queryChoice(ctx, 'situacao', STATUSES);
      return ctx.db
        .c('campanhas')
        .all()
        .filter((c) => !status || c.status === status)
        .map(({ recipientIds, ...c }) => ({ ...c, recipientCount: recipientIds.length, bannerUrl: c.bannerId ? `img/banner/${c.bannerId}.svg` : null }));
    },
  },
  { method: 'GET', path: '/campanhas/:id', run: (ctx) => getCampaign(ctx) },
  {
    method: 'POST',
    path: '/campanhas',
    profiles: WRITERS,
    async run(ctx) {
      return created(ctx.db.insert('campanhas', readCampaign(ctx, await bodyOf(ctx))));
    },
  },
  {
    method: 'PUT',
    path: '/campanhas/:id',
    profiles: WRITERS,
    async run(ctx) {
      const current = getCampaign(ctx);
      return ctx.db.put('campanhas', { ...current, ...readCampaign(ctx, await bodyOf(ctx), current) });
    },
  },
  {
    method: 'DELETE',
    path: '/campanhas/:id',
    profiles: WRITERS,
    run(ctx) {
      const campaign = getCampaign(ctx);
      if (campaign.status === 'enviada') throw conflict('Campanha enviada não pode ser excluída.');
      ctx.db.remove('campanhas', campaign.id);
      return undefined;
    },
  },
  {
    method: 'POST',
    path: '/campanhas/:id/publico',
    async run(ctx) {
      const campaign = getCampaign(ctx);
      const body = await bodyOf(ctx).catch(() => ({}) as Record<string, unknown>);
      const filter = typeof body['audienceFilter'] === 'string' ? body['audienceFilter'] : campaign.audienceFilter;
      const list = audienceOf(ctx, filter);
      const today = ctx.server.now().slice(0, 10);
      return { audienceFilter: filter, total: list.length, sample: list.slice(0, 50).map((c) => customerRow(ctx.db, c, today)) };
    },
  },
];
