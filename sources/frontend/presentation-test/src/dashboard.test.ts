/*
 * Painel: cartões empilhados pelo leitor (quais e em que ordem vão no endereço), período, carga com
 * token e sem recarga ao passar pelo caminho.
 */
import { DashboardGet } from 'petshop-shared-api';
import { PeriodPickerScope } from 'petshop-frontend-presentation/components';
import {
  AgendaCardScope,
  DashboardScope,
  GoalCardScope,
  SalesCardScope,
  type DashboardData,
} from 'petshop-frontend-presentation/dashboard';
import { RestrictedScope } from 'petshop-frontend-presentation/restricted';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { settle } from 'wdc-cube-test';
import { holdCalls, screenOf, sessionOf, startPetshop } from './harness';

afterEach(() => vi.restoreAllMocks());

/** Resposta de `/painel` de teste; `revenue` distingue uma carga da outra. */
function dataOf(revenue = 123_456): DashboardData {
  return {
    date: '2026-12-04',
    units: [1],
    visits: { total: 20, done: 8, inProgress: 2, upcoming: 9, cancelled: 1 },
    occupancy: 0.72,
    sales: { count: 10, revenue, ticket: 12_345 },
    goal: { monthly: 10_000_000, achieved: 6_800_000, ratio: 0.68 },
    daily: [
      { date: '2026-12-03', revenue: 100_000, count: 7 },
      { date: '2026-12-04', revenue, count: 10 },
    ],
    topProducts: [
      { id: 3, name: 'Ração A', shortName: 'Ração A', quantity: 30, revenue: 90_000 },
      { id: 4, name: 'Areia B', shortName: 'Areia B', quantity: 10, revenue: 20_000 },
    ],
    campaigns: [{ id: 2, title: 'Vacinação', bannerUrl: 'img/banner/2.svg' }],
    next: [
      {
        id: 50,
        unitId: 1,
        petId: 9,
        serviceIds: [1, 2],
        professionalId: 4,
        start: '2026-12-04T15:30',
        end: '2026-12-04T16:30',
        status: 'agendado',
        notes: '',
        events: [],
        petName: 'Rex',
        speciesId: 'cao',
        customerId: 7,
        customerName: 'Ana',
        serviceNames: ['Banho', 'Tosa'],
        category: 'banho',
        professionalName: 'Davi',
        color: '#ff0000',
        price: 9000,
      },
    ],
    alerts: { lowStock: 3, expiring: 0 },
  };
}

/** O painel como função (unidade, período), que os testes espionam e seguram; a ação `DashboardGet` a chama. */
const dashboardApi = { load: async (_unit: number, _period: string): Promise<DashboardData> => dataOf() };

async function start(location: string) {
  const load = vi.spyOn(dashboardApi, 'load').mockResolvedValue(dataOf());
  vi.spyOn(DashboardGet.prototype, 'run').mockImplementation(async function (this: DashboardGet) {
    const dashboard = await dashboardApi.load(Number(this.queryParams['unidade']), String(this.queryParams['periodo']));
    return { status: 200, elapsedMs: 0, dashboard };
  });
  const h = await startPetshop(location, { session: sessionOf('gerente') });
  return { h, load, screen: () => screenOf(h) as DashboardScope };
}

describe('painel', () => {
  it('partida a frio: cartões padrão, período padrão fora do endereço, dados em cada cartão', async () => {
    const { h, load, screen } = await start('/loja/painel');
    expect(h.history.token).toBe('/loja/painel');
    expect(h.scope.body).toBeInstanceOf(RestrictedScope);
    expect(load).toHaveBeenCalledWith(1, '30d');
    const dash = screen();
    expect(dash.periodPicker).toBeInstanceOf(PeriodPickerScope);
    expect(dash.periodPicker!.period).toBe('30d');
    expect(dash.cards.map((card) => card.title)).toEqual([
      'Atendimentos de hoje',
      'Faturamento',
      'Meta do mês',
      'Campanhas no ar',
      'Mais vendidos',
      'Alertas de estoque',
    ]);
    const agenda = dash.cards[0] as AgendaCardScope;
    expect(agenda.loading).toBe(false);
    expect(agenda.occupancyPercent).toBe(72);
    expect(agenda.next[0]!.when).toBe('15:30');
    expect(agenda.next[0]!.services).toBe('Banho + Tosa');
    const sales = dash.cards[1] as SalesCardScope;
    expect(sales.revenueLabel).toMatch(/1\.234,56/);
    expect(sales.daily.map((day) => day.label)).toEqual(['03/12', '04/12']);
    expect((dash.cards[2] as GoalCardScope).ratioLabel).toBe('68% da meta');
    expect(dash.hidden).toEqual([]);
    expect(dash.isDefault).toBe(true);
    h.release();
  });

  it('o link abre igual: cartões e período do endereço, na ordem pedida', async () => {
    const { h, load, screen } = await start('/loja/painel?pna=mes&pnb=metas,agenda');
    expect(h.history.token).toBe('/loja/painel?pna=mes&pnb=metas,agenda');
    expect(load).toHaveBeenCalledWith(1, 'mes');
    expect(screen().cards.map((card) => card.constructor.name)).toEqual(
      expect.arrayContaining([expect.stringMatching(/GoalCardScope/), expect.stringMatching(/AgendaCardScope/)]),
    );
    expect(screen().cards[0]).toBeInstanceOf(GoalCardScope);
    expect(screen().cards[0]!.first).toBe(true);
    expect(screen().cards[1]!.last).toBe(true);
    expect(screen().hidden.map((option) => option.id)).toEqual(['vendas', 'campanhas', 'produtos', 'alertas']);
    h.release();
  });

  it('cartões desconhecidos e repetidos saem do endereço; nenhum cartão é "-"', async () => {
    const a = await start('/loja/painel?pnb=metas,xis,metas&pna=ontem');
    expect(a.h.history.token).toBe('/loja/painel?pnb=metas');
    a.h.release();
    vi.restoreAllMocks();
    const b = await start('/loja/painel?pnb=-');
    expect(b.screen().cards).toEqual([]);
    expect(b.h.history.token).toBe('/loja/painel?pnb=-');
    b.h.release();
  });

  it('arrumar: subir, tirar, acrescentar e restaurar mudam o endereço sem recarregar', async () => {
    const { h, load, screen } = await start('/loja/painel?pnb=agenda,vendas,metas');
    const dash = screen();
    const goal = dash.cards[2]!;
    await goal.onMoveUp();
    await h.settle();
    expect(h.history.token).toBe('/loja/painel?pnb=agenda,metas,vendas');
    expect(dash.cards[1]).toBe(goal); // o mesmo objeto: a view não refaz o cartão

    await dash.cards[0]!.onRemove();
    await h.settle();
    expect(h.history.token).toBe('/loja/painel?pnb=metas,vendas');

    await dash.onAddCard('produtos');
    await h.settle();
    expect(h.history.token).toBe('/loja/painel?pnb=metas,vendas,produtos');
    // o cartão novo já nasce com os dados em mãos
    expect(dash.cards[2]!.loading).toBe(false);

    await dash.onResetCards();
    await h.settle();
    expect(h.history.token).toBe('/loja/painel');
    expect(load).toHaveBeenCalledTimes(1);
    h.release();
  });

  it('trocar o período recarrega e escreve no endereço; a resposta velha perde a corrida', async () => {
    const { h, load, screen } = await start('/loja/painel?pnb=vendas');
    const sales = screen().cards[0] as SalesCardScope;
    load.mockReset();
    const held = holdCalls(dashboardApi, 'load');
    load.mockImplementation(async (_unit, period) => dataOf(period === '90d' ? 222 : 111));
    await screen().periodPicker!.onPick('7d');
    await screen().periodPicker!.onPick('90d');
    await h.settle();
    expect(h.history.token).toBe('/loja/painel?pna=90d&pnb=vendas');
    expect(held.calls).toHaveLength(2);
    held.calls[1]!.release();
    await h.settle();
    held.calls[0]!.release();
    await h.settle();
    expect(sales.revenue).toBe(222);
    expect(sales.periodLabel).toBe('Últimos 90 dias');
    held.restore();
    h.release();
  });

  it('falha de carga fica no painel, sem aviso global; tentar de novo recarrega', async () => {
    const { h, load, screen } = await start('/loja/painel?pnb=metas');
    load.mockRejectedValueOnce(new Error('Sem resposta do servidor.'));
    await screen().periodPicker!.onPick('hoje');
    await h.settle();
    expect(screen().error).toBe('Sem resposta do servidor.');
    expect(h.scope.alert).toBeUndefined();
    await screen().onRetry();
    await h.settle();
    expect(screen().error).toBe('');
    expect(load).toHaveBeenCalledTimes(3);
    h.release();
  });

  it('F5, voltar e avançar: o histórico refaz o painel do endereço, sem recarga se nada mudou', async () => {
    const { h, load, screen } = await start('/loja/painel?pnb=metas');
    const dash = screen();
    h.history.navigate('/loja/painel?pnb=metas,vendas');
    await h.settle();
    expect(screenOf(h)).toBe(dash);
    expect(dash.cards).toHaveLength(2);
    expect(load).toHaveBeenCalledTimes(1);
    h.history.navigate('/loja/painel?pna=hoje&pnb=metas,vendas');
    await h.settle();
    expect(load).toHaveBeenLastCalledWith(1, 'hoje');
    h.release();
  });

  it('o cartão de alertas leva ao estoque com só os alertas', async () => {
    const { h, screen } = await start('/loja/painel?pnb=alertas');
    const alerts = screen().cards[0] as unknown as { onOpenStock: () => Promise<void> };
    await alerts.onOpenStock();
    await settle();
    h.takeErrors(); // a tela do estoque (outra área) tenta carregar sem servidor: não é assunto deste teste
    expect(h.history.token).toMatch(/^\/loja\/estoque\?.*esb=1/);
    h.release();
  });
});
