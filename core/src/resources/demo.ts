/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Imagens geradas, tarefas lentas e os controles da demonstração (`/_demo`: latência, falhas,
 * restaurar, estado). Imagens e `/_demo` não pedem sessão nem sofrem latência.
 */
import { CampaignCriteria } from '../data/criteria';
import type { PetshopData } from '../data/petshop-data';
import { badRequest, notFound, text } from '../http';
import { avatarSvg, bannerSvg, petSvg, productSvg, unitLogoSvg } from '../images/svg';
import { bodyOf, type Ctx, type Route } from '../route';
import { BRANDS } from '../seed/names';
import { COAT_COLORS, groupInPortuguese } from '../seed/taxonomy';

/** Caminho de categorias até a raiz, pelos repositórios. */
async function categoryPath(data: PetshopData, categoryId: number): Promise<string[]> {
  const names: string[] = [];
  let current = await data.categories.fetchById(categoryId);
  for (let guard = 0; current && guard < 10; guard++) {
    names.unshift(current.name);
    current = current.parentId === null ? null : await data.categories.fetchById(current.parentId);
  }
  return names;
}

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
    async run(ctx) {
      const pet = await ctx.data.pets.fetchById(svgId(ctx));
      if (!pet) throw notFound('pet');
      const breed = pet.breedId ? await ctx.data.breeds.fetchById(pet.breedId) : null;
      const variant = Number(ctx.query.get('v') ?? 0) || 0;
      return svgResponse(petSvg({ id: pet.id, name: pet.name, speciesId: pet.speciesId, color: COAT_COLORS[pet.coat] ?? '#b08a64', group: groupInPortuguese(breed?.group ?? ''), variant }));
    },
  },
  {
    method: 'GET',
    path: '/img/produto/:file',
    auth: false,
    simulate: false,
    async run(ctx) {
      const product = await ctx.data.products.fetchById(svgId(ctx));
      if (!product) throw notFound('product');
      // o desenho é escolhido pela categoria raiz em português (o mesmo em todo idioma); a marca não se traduz
      const brand = BRANDS.find((b) => product.name.includes(b)) ?? product.name.split(' ')[0]!;
      return svgResponse(productSvg({ id: product.id, name: product.name, root: (await categoryPath(ctx.data.withLocale('pt-BR'), product.categoryId))[0] ?? '', brand }));
    },
  },
  {
    method: 'GET',
    path: '/img/avatar/:file',
    auth: false,
    simulate: false,
    async run(ctx) {
      const user = await ctx.data.users.fetchById(svgId(ctx));
      if (!user) throw notFound('user');
      return svgResponse(avatarSvg(user.initials, user.hue, user.name));
    },
  },
  {
    method: 'GET',
    path: '/img/tutor/:file',
    auth: false,
    simulate: false,
    async run(ctx) {
      const customer = await ctx.data.customers.fetchById(svgId(ctx));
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
    async run(ctx) {
      const id = svgId(ctx);
      const [byBanner] = await ctx.data.campaigns.fetch(new CampaignCriteria().bannerId().eq(id), 0, 1);
      const campaign = byBanner ?? (await ctx.data.campaigns.fetchById(id));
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
    async run(ctx) {
      const unit = await ctx.data.units.fetchById(svgId(ctx));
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
      const state = await ctx.server.backend.demo.state();
      return { ...state.config, anchor: state.anchor, seedVersion: state.seedVersion };
    },
  },
  {
    method: 'PUT',
    path: '/_demo/config',
    auth: false,
    simulate: false,
    async run(ctx) {
      const meta = await ctx.server.backend.demo.state();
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
      await ctx.server.backend.demo.setConfig({ latencyMin, latencyMax, failRate });
      return { latencyMin, latencyMax, failRate, anchor: meta.anchor, seedVersion: meta.seedVersion };
    },
  },
  {
    method: 'POST',
    path: '/_demo/restaurar',
    auth: false,
    simulate: false,
    async run(ctx) {
      ctx.server.tasks.clear();
      const state = await ctx.server.backend.demo.restore();
      return { anchor: state.anchor, seedMs: state.seedMs, counts: await ctx.server.backend.demo.counts() };
    },
  },
  {
    method: 'GET',
    path: '/_demo/estado',
    auth: false,
    simulate: false,
    async run(ctx) {
      const { demo } = ctx.server.backend;
      const state = await demo.state();
      return { anchor: state.anchor, seedVersion: state.seedVersion, seedMs: state.seedMs, config: state.config, counts: await demo.counts(), journal: await demo.storage() };
    },
  },
];
