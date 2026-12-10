/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Imagens geradas, tarefas lentas e os controles da demonstração (`/_demo`: latência, falhas,
 * restaurar, estado). Imagens e `/_demo` não pedem sessão nem sofrem latência.
 */
import { badRequest, notFound, text } from '../http';
import { avatarSvg, bannerSvg, petSvg, productSvg, unitLogoSvg } from '../images/svg';
import { bodyOf, type Ctx, type Route } from '../route';
import { BRANDS } from '../seed/names';
import { COAT_COLORS, groupInPortuguese } from '../seed/taxonomy';
import { categoryPath } from './shared';

/** Id do arquivo `/img/x/<id>.svg`. */
function svgId(ctx: Ctx): number {
  const match = /^(\d{1,9})\.svg$/.exec(ctx.params['file'] ?? '');
  if (!match) throw notFound('image');
  return Number(match[1]);
}

const svgResponse = (body: string) => text(body, 'image/svg+xml', true);

export const demoRoutes: Route[] = [
  {
    method: 'GET',
    path: '/img/pet/:file',
    auth: false,
    simulate: false,
    run(ctx) {
      const pet = ctx.db.c('pets').get(svgId(ctx));
      if (!pet) throw notFound('pet');
      const breed = pet.breedId ? ctx.db.c('racas').get(pet.breedId) : undefined;
      const variant = Number(ctx.query.get('v') ?? 0) || 0;
      return svgResponse(petSvg({ id: pet.id, name: pet.name, speciesId: pet.speciesId, color: COAT_COLORS[pet.coat] ?? '#b08a64', group: groupInPortuguese(breed?.group ?? ''), variant }));
    },
  },
  {
    method: 'GET',
    path: '/img/produto/:file',
    auth: false,
    simulate: false,
    run(ctx) {
      const product = ctx.db.c('produtos').get(svgId(ctx));
      if (!product) throw notFound('product');
      // o desenho é escolhido pela categoria raiz em português (o mesmo em todo idioma); a marca não se traduz
      const brand = BRANDS.find((b) => product.name.includes(b)) ?? product.name.split(' ')[0]!;
      return svgResponse(productSvg({ id: product.id, name: product.name, root: categoryPath(ctx.db.database.view('pt-BR'), product.categoryId)[0] ?? '', brand }));
    },
  },
  {
    method: 'GET',
    path: '/img/avatar/:file',
    auth: false,
    simulate: false,
    run(ctx) {
      const user = ctx.db.c('usuarios').get(svgId(ctx));
      if (!user) throw notFound('user');
      return svgResponse(avatarSvg(user.initials, user.hue, user.name));
    },
  },
  {
    method: 'GET',
    path: '/img/tutor/:file',
    auth: false,
    simulate: false,
    run(ctx) {
      const customer = ctx.db.c('tutores').get(svgId(ctx));
      if (!customer) throw notFound('customer');
      const parts = customer.name.split(' ');
      return svgResponse(avatarSvg(`${parts[0]![0]}${parts.at(-1)![0]}`, (customer.id * 37) % 360, customer.name));
    },
  },
  {
    method: 'GET',
    path: '/img/banner/:file',
    auth: false,
    simulate: false,
    run(ctx) {
      const id = svgId(ctx);
      const campaign = ctx.db.c('campanhas').all().find((c) => c.bannerId === id) ?? ctx.db.c('campanhas').get(id);
      const body = bannerSvg(id, campaign?.title ?? 'Patas & Cia');
      // `?w=` dá o tamanho de exibição (o desenho é o mesmo): o TBanner mostra a imagem no tamanho natural
      const width = Number(ctx.query.get('w'));
      if (!Number.isInteger(width) || width < 160 || width > 800) return svgResponse(body);
      return svgResponse(body.replace('width="800" height="240"', `width="${width}" height="${Math.round((width * 240) / 800)}"`));
    },
  },
  {
    method: 'GET',
    path: '/img/unidade/:file',
    auth: false,
    simulate: false,
    run(ctx) {
      const unit = ctx.db.c('unidades').get(svgId(ctx));
      if (!unit) throw notFound('unit');
      return svgResponse(unitLogoSvg(unit.id, unit.name));
    },
  },

  {
    method: 'GET',
    path: '/tarefas/:id',
    simulate: false,
    run(ctx) {
      const task = ctx.server.tasks.get(Number(ctx.params['id']));
      if (!task) throw notFound('task');
      const progress = Math.min(1, (ctx.server.clock() - task.startedAt) / Math.max(1, task.duration));
      const done = progress >= 1;
      return { id: task.id, kind: task.kind, progress, done, ...(done && (task.error !== undefined ? { error: ctx.i18n.t(task.error) } : { result: task.result })) };
    },
  },

  {
    method: 'GET',
    path: '/_demo/config',
    auth: false,
    simulate: false,
    async run(ctx) {
      const { meta } = await ctx.server.state();
      return { ...meta.config, anchor: meta.anchor, seedVersion: meta.seedVersion };
    },
  },
  {
    method: 'PUT',
    path: '/_demo/config',
    auth: false,
    simulate: false,
    async run(ctx) {
      const { meta } = await ctx.server.state();
      const body = await bodyOf(ctx);
      const num = (field: string, min: number, max: number, fallback: number) => {
        const value = body[field];
        if (value === undefined) return fallback;
        if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) throw badRequest('demo.range', { field, min, max });
        return value;
      };
      const latencyMin = Math.round(num('latencyMin', 0, 10_000, meta.config.latencyMin));
      const latencyMax = Math.round(num('latencyMax', 0, 10_000, meta.config.latencyMax));
      if (latencyMax < latencyMin) throw badRequest('demo.latency');
      const failRate = num('failRate', 0, 1, meta.config.failRate);
      await ctx.server.setConfig({ latencyMin, latencyMax, failRate });
      return { latencyMin, latencyMax, failRate, anchor: meta.anchor, seedVersion: meta.seedVersion };
    },
  },
  {
    method: 'POST',
    path: '/_demo/restaurar',
    auth: false,
    simulate: false,
    async run(ctx) {
      const state = await ctx.server.restore();
      return { anchor: state.meta.anchor, seedMs: state.seedMs, counts: state.db.counts() };
    },
  },
  {
    method: 'GET',
    path: '/_demo/estado',
    auth: false,
    simulate: false,
    async run(ctx) {
      const state = await ctx.server.state();
      return { anchor: state.meta.anchor, seedVersion: state.meta.seedVersion, seedMs: state.seedMs, config: state.meta.config, counts: state.db.counts(), journal: await ctx.server.journal.size() };
    },
  },
];
