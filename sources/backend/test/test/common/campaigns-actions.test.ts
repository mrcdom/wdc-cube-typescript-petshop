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
  DashboardGet,
  DEMO_PASSWORD,
  ReportGet,
  ReportQuery,
  RestError,
  RestErrors,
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
});
