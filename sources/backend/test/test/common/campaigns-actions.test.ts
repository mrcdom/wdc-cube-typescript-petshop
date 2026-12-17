/*
 * The `campaigns` and `reports` subjects via actions, end to end: the actions client (`petshop-shared-api`, default
 * transport over `fetch`) against the run's server (SQL on PGlite or PostgreSQL, Nest). Checks the Outcome, the structured
 * errors (`is` and `reason`), the messages in the session's language and the raw response (the same as before, with
 * the extra `reason`).
 */
import {
  CampaignAudience,
  CampaignCreate,
  CampaignDelete,
  CampaignGet,
  CampaignQuery,
  CampaignUpdate,
  CategoryQuery,
  DashboardGet,
  DEMO_PASSWORD,
  ProductGet,
  ReportGet,
  ReportQuery,
  RestError,
  RestErrors,
  SaleGet,
  SaleQuery,
  SessionCreate,
  type CampaignStatus,
  type Session,
  type TreeReport,
} from 'petshop-shared-api';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { testApi } from '../support/helpers';

/** Own base: only the actions' requests go to the in-process API (Nest under test uses the real `fetch`). */
const BASE = 'http://campaigns.test/api';

let api: ReturnType<typeof testApi> | undefined;

beforeEach(() => {
  // created on the first request: tests that do not call the API do not start a server
  api = undefined;
  const realFetch = globalThis.fetch;
  vi.stubGlobal('fetch', (url: string, init: RequestInit) =>
    url.startsWith(BASE) ? (api ??= testApi()).handle(new Request(url.replace('http://campaigns.test', 'http://localhost'), init)) : realFetch(url, init),
  );
});
afterEach(() => vi.unstubAllGlobals());

async function signIn(login = 'ana', locale = 'pt-BR'): Promise<Session> {
  const { session } = await new SessionCreate({ fields: { login, password: DEMO_PASSWORD } }).run({ locale, baseUrl: BASE });
  return { token: session.token, locale, baseUrl: BASE };
}

/** The failure of a run (or a test error, if it did not fail). */
async function failureOf(run: Promise<unknown>): Promise<RestError> {
  const caught = await run.then(
    () => undefined,
    (error: unknown) => error,
  );
  if (!(caught instanceof RestError)) throw new Error(`expected RestError, got ${String(caught)}`);
  return caught;
}

describe('campaigns via actions', () => {
  it('create (201), read, save, audience preview, schedule, delete (204)', async () => {
    const ana = await signIn('ana');
    const created = await new CampaignCreate({ fields: { title: 'Actions test', html: '<p>oi</p><script>x</script>', audienceFilter: 'marketing=1' } }).run(
      ana,
    );
    expect(created.status).toBe(201);
    expect(created.campaign).toMatchObject({ title: 'Actions test', status: 'draft', recipientIds: [], bannerId: null });
    expect(created.campaign.html).not.toContain('script');
    const id = created.campaign.id;
    expect((await new CampaignGet({ id }).run(ana)).campaign.title).toBe('Actions test');
    const { campaigns } = await new CampaignQuery({ status: 'draft' }).run(ana);
    expect(campaigns.find((c) => c.id === id)).toMatchObject({ recipientCount: 0, bannerUrl: null });
    expect(campaigns.every((c) => c.status === 'draft')).toBe(true);

    const { preview } = await new CampaignAudience({ id }).run(ana);
    expect(preview.audienceFilter).toBe('marketing=1');
    expect(preview.sample.length).toBe(Math.min(50, preview.total));
    const { preview: other } = await new CampaignAudience({ id, fields: { audienceFilter: 'species=cat' } }).run(ana);
    expect(other.audienceFilter).toBe('species=cat');

    const { campaign } = await new CampaignUpdate({ id, fields: { title: 'Revised test', status: 'scheduled' } }).run(ana);
    expect(campaign).toMatchObject({ id, title: 'Revised test', status: 'scheduled', html: created.campaign.html });
    expect(campaign.recipientIds.length).toBe(preview.total);

    expect((await new CampaignDelete({ id }).run(ana)).status).toBe(204);
    const gone = await failureOf(new CampaignGet({ id }).run(ana));
    expect(gone.is(CampaignGet.Errors.NotFound)).toBe(true);
    expect(gone.is(RestErrors.NotFound)).toBe(true);
    expect(gone.reason).toBe('campaigns.not_found');
    expect(gone.message).toBe('Campanha não encontrado.');
  });

  it('a sent campaign can be neither changed nor deleted; validation, profile and query status', async () => {
    const ana = await signIn('ana', 'en-US');
    const { campaign } = await new CampaignCreate({ fields: { title: 'Sent', status: 'sent' } }).run(ana);
    const readOnly = await failureOf(new CampaignUpdate({ id: campaign.id, fields: { title: 'Other' } }).run(ana));
    expect(readOnly.is(CampaignUpdate.Errors.SentReadOnly)).toBe(true);
    expect([readOnly.status, readOnly.code, readOnly.reason]).toEqual([409, 'conflict', 'campaigns.sent_read_only']);
    const del = await failureOf(new CampaignDelete({ id: campaign.id }).run(ana));
    expect(del.is(CampaignDelete.Errors.SentDelete)).toBe(true);
    expect(del.is(CampaignUpdate.Errors.SentReadOnly)).toBe(false);
    expect(del.reason).toBe('campaigns.sent_delete');

    const invalid = await failureOf(new CampaignCreate({ fields: { html: 'no title' } }).run(ana));
    expect(invalid.is(CampaignCreate.Errors.Invalid)).toBe(true);
    expect(invalid.reason).toBeUndefined();

    const bruno = await signIn('bruno');
    expect((await failureOf(new CampaignCreate({ fields: { title: 'X' } }).run(bruno))).is(RestErrors.Forbidden)).toBe(true);
    // a value outside the list (the type does not allow it: forced)
    const badChoice = await failureOf(new CampaignQuery({ status: 'bogus' as CampaignStatus }).run(ana));
    expect(badChoice.is(RestErrors.BadRequest)).toBe(true);
  });
});

describe('reports via actions', () => {
  it('dashboard, list and one report; errors with reason', async () => {
    const ana = await signIn('ana');
    const { dashboard } = await new DashboardGet({ unit: 1, period: '7d' }).run(ana);
    expect(dashboard.units).toEqual([1]);
    expect(dashboard.daily).toHaveLength(7);
    const { names } = await new ReportQuery().run(ana);
    expect(names).toContain('catalog');
    const { report } = await new ReportGet({ name: 'catalog', period: '30d' }).run(ana);
    expect((report as TreeReport).tree.id).toBe('root');

    const missing = await failureOf(new ReportGet({ name: 'bogus' as 'catalog' }).run(ana));
    expect(missing.is(ReportGet.Errors.NotFound)).toBe(true);
    expect([missing.status, missing.reason, missing.message]).toEqual([404, 'reports.not_found', 'Relatório não encontrado.']);
    const pet = await failureOf(new ReportGet({ name: 'weight', pet: 999_999 }).run(ana));
    expect(pet.is(ReportGet.Errors.PetNotFound)).toBe(true);
    const unit = await failureOf(new DashboardGet({ unit: 999 }).run(ana));
    expect(unit.is(DashboardGet.Errors.UnitMissing)).toBe(true);
    expect([unit.status, unit.code, unit.reason]).toEqual([400, 'bad_request', 'request.unit_missing']);
  });

  it('top products: the first products of each top category by revenue, against the paid sales read one by one', async () => {
    const ana = await signIn('ana');
    // the oracle: every paid sale of the scope, its product items, each product's top category
    const sales = [];
    for (let page = 0; ; page++) {
      const { page: slice } = await new SaleQuery({ unit: 2, period: '7d', status: 'paid', page, size: 100 }).run(ana);
      sales.push(...slice.items);
      if (sales.length >= slice.total || slice.items.length === 0) break;
    }
    expect(sales.length).toBeGreaterThan(20);
    const { categories } = await new CategoryQuery().run(ana);
    const parents = new Map(categories.map((c) => [c.id, c.parentId]));
    const rootOf = (id: number): number => {
      const parent = parents.get(id);
      return parent == null ? id : rootOf(parent);
    };
    const categoryOf = new Map<number, number>();
    const byRoot = new Map<number, { revenue: number; customers: Set<number>; products: Map<number, number> }>();
    for (const row of sales) {
      const { sale } = await new SaleGet({ id: row.id }).run(ana);
      for (const item of sale.items.filter((i) => i.kind === 'product')) {
        if (!categoryOf.has(item.refId)) categoryOf.set(item.refId, (await new ProductGet({ id: item.refId }).run(ana)).product.categoryId);
        const root = rootOf(categoryOf.get(item.refId)!);
        const sums = byRoot.get(root) ?? { revenue: 0, customers: new Set<number>(), products: new Map<number, number>() };
        sums.revenue += item.subtotal;
        if (sale.customerId !== null) sums.customers.add(sale.customerId);
        sums.products.set(item.refId, (sums.products.get(item.refId) ?? 0) + item.subtotal);
        byRoot.set(root, sums);
      }
    }
    const expected = [...byRoot]
      .sort(([a, x], [b, y]) => y.revenue - x.revenue || a - b)
      .slice(0, 8)
      .map(([root, sums]) => ({
        id: `c${root}`,
        value: sums.revenue,
        customers: sums.customers.size,
        children: [...sums.products]
          .sort(([a, x], [b, y]) => y - x || a - b)
          .slice(0, 5)
          .map(([id, value]) => ({ id: `p${id}`, value })),
      }));

    const { report } = await new ReportGet({ name: 'top-products', unit: 2, period: '7d' }).run(ana);
    const { tree } = report as TreeReport;
    expect(tree.name).toBe('Mais vendidos por categoria');
    expect(tree.value).toBe(expected.reduce((sum, c) => sum + c.value, 0));
    expect(tree.children!.map((c) => ({ id: c.id, value: c.value, children: c.children!.map((p) => ({ id: p.id, value: p.value })) }))).toEqual(
      expected.map(({ customers: _customers, ...c }) => c),
    );
    // each category's name says how many customers bought in it
    for (const [i, c] of tree.children!.entries()) {
      const name = categories.find((k) => `c${k.id}` === c.id)!.name;
      expect(c.name).toBe(`${name} · ${expected[i]!.customers} clientes`);
    }
    expect(tree.children!.flatMap((c) => c.children!).every((p) => p.name !== '')).toBe(true);
  });
});
