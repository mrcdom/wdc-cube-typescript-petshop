/*
 * Os assuntos `campaigns` e `reports` por ações, de ponta a ponta: o cliente das ações (`petshop-shared-api`, transporte
 * padrão sobre `fetch`) contra o servidor da rodada (worker em memória, SQL, Nest). Confere o Outcome, os erros
 * estruturados (`is` e `reason`), as mensagens no idioma da sessão e a resposta crua (a mesma de antes, com a
 * `reason` a mais).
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
  type Session,
  type TreeReport,
} from 'petshop-shared-api';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { testApi } from '../support/helpers';

/** Base própria: só os pedidos das ações vão à API em processo (o Nest em teste usa o `fetch` de verdade). */
const BASE = 'http://campanhas.teste/api';

let api: ReturnType<typeof testApi> | undefined;

beforeEach(() => {
  // criada no primeiro pedido: os testes que não chamam a API não sobem servidor
  api = undefined;
  const realFetch = globalThis.fetch;
  vi.stubGlobal('fetch', (url: string, init: RequestInit) =>
    url.startsWith(BASE) ? (api ??= testApi()).handle(new Request(url.replace('http://campanhas.teste', 'http://localhost'), init)) : realFetch(url, init),
  );
});
afterEach(() => vi.unstubAllGlobals());

async function signIn(login = 'ana', locale = 'pt-BR'): Promise<Session> {
  const { session } = await new SessionCreate().login(login).password(DEMO_PASSWORD).run({ locale, baseUrl: BASE });
  return { token: session.token, locale, baseUrl: BASE };
}

/** A falha de uma execução (ou erro do teste, se não falhou). */
async function failureOf(run: Promise<unknown>): Promise<RestError> {
  const caught = await run.then(
    () => undefined,
    (error: unknown) => error,
  );
  if (!(caught instanceof RestError)) throw new Error(`esperava RestError, veio ${String(caught)}`);
  return caught;
}

describe('campaigns por ações', () => {
  it('criar (201), ler, gravar, prévia do público, agendar, excluir (204)', async () => {
    const ana = await signIn('ana');
    const created = await new CampaignCreate().title('Teste das ações').html('<p>oi</p><script>x</script>').audienceFilter('marketing=1').run(ana);
    expect(created.status).toBe(201);
    expect(created.campaign).toMatchObject({ title: 'Teste das ações', status: 'rascunho', recipientIds: [], bannerId: null });
    expect(created.campaign.html).not.toContain('script');
    const id = created.campaign.id;
    expect((await new CampaignGet().id(id).run(ana)).campaign.title).toBe('Teste das ações');
    const { campaigns } = await new CampaignQuery().status('rascunho').run(ana);
    expect(campaigns.find((c) => c.id === id)).toMatchObject({ recipientCount: 0, bannerUrl: null });
    expect(campaigns.every((c) => c.status === 'rascunho')).toBe(true);

    const { preview } = await new CampaignAudience().id(id).run(ana);
    expect(preview.audienceFilter).toBe('marketing=1');
    expect(preview.sample.length).toBe(Math.min(50, preview.total));
    const { preview: other } = await new CampaignAudience().id(id).audienceFilter('especie=gato').run(ana);
    expect(other.audienceFilter).toBe('especie=gato');

    const { campaign } = await new CampaignUpdate().id(id).title('Teste revisto').status('agendada').run(ana);
    expect(campaign).toMatchObject({ id, title: 'Teste revisto', status: 'agendada', html: created.campaign.html });
    expect(campaign.recipientIds.length).toBe(preview.total);

    expect((await new CampaignDelete().id(id).run(ana)).status).toBe(204);
    const gone = await failureOf(new CampaignGet().id(id).run(ana));
    expect(gone.is(CampaignGet.Errors.NotFound)).toBe(true);
    expect(gone.is(RestErrors.NotFound)).toBe(true);
    expect(gone.reason).toBe('campaigns.not_found');
    expect(gone.message).toBe('Campanha não encontrado.');
  });

  it('enviada não se altera nem se exclui; validação, perfil e situação da consulta', async () => {
    const ana = await signIn('ana', 'en-US');
    const { campaign } = await new CampaignCreate().fields({ title: 'Enviada', status: 'enviada' }).run(ana);
    const readOnly = await failureOf(new CampaignUpdate().id(campaign.id).title('Outra').run(ana));
    expect(readOnly.is(CampaignUpdate.Errors.SentReadOnly)).toBe(true);
    expect([readOnly.status, readOnly.code, readOnly.reason]).toEqual([409, 'conflito', 'campaigns.sent_read_only']);
    const del = await failureOf(new CampaignDelete().id(campaign.id).run(ana));
    expect(del.is(CampaignDelete.Errors.SentDelete)).toBe(true);
    expect(del.is(CampaignUpdate.Errors.SentReadOnly)).toBe(false);
    expect(del.reason).toBe('campaigns.sent_delete');

    const invalid = await failureOf(new CampaignCreate().fields({ html: 'sem título' }).run(ana));
    expect(invalid.is(CampaignCreate.Errors.Invalid)).toBe(true);
    expect(invalid.reason).toBeUndefined();

    const bruno = await signIn('bruno');
    expect((await failureOf(new CampaignCreate().title('X').run(bruno))).is(RestErrors.Forbidden)).toBe(true);
    const query = new CampaignQuery();
    query.queryParams['situacao'] = 'xis';
    const badChoice = await failureOf(query.run(ana));
    expect(badChoice.is(RestErrors.BadRequest)).toBe(true);
  });
});

describe('reports por ações', () => {
  it('painel, lista e um relatório; erros com reason', async () => {
    const ana = await signIn('ana');
    const { dashboard } = await new DashboardGet().unit(1).period('7d').run(ana);
    expect(dashboard.units).toEqual([1]);
    expect(dashboard.daily).toHaveLength(7);
    const { names } = await new ReportQuery().run(ana);
    expect(names).toContain('catalogo');
    const { report } = await new ReportGet().name('catalogo').unit(null).period('30d').run(ana);
    expect((report as TreeReport).tree.id).toBe('raiz');

    const missing = await failureOf(new ReportGet().name('xis' as 'catalogo').run(ana));
    expect(missing.is(ReportGet.Errors.NotFound)).toBe(true);
    expect([missing.status, missing.reason, missing.message]).toEqual([404, 'reports.not_found', 'Relatório não encontrado.']);
    const pet = await failureOf(new ReportGet().name('peso').pet(999_999).run(ana));
    expect(pet.is(ReportGet.Errors.PetNotFound)).toBe(true);
    const unit = await failureOf(new DashboardGet().unit(999).run(ana));
    expect(unit.is(DashboardGet.Errors.UnitMissing)).toBe(true);
    expect([unit.status, unit.code, unit.reason]).toEqual([400, 'pedido', 'request.unit_missing']);
  });
});
