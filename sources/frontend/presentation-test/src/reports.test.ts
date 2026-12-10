/*
 * Relatórios: abas como filhos dedicados (a ativa e os parâmetros dela no endereço), período, troca de aba
 * sem flip, carga com token e sem recarga ao passar pelo caminho.
 */
import { BasketReportScope, ReportsScope, SalesReportScope, TreeReportScope, UnitsReportScope, type ReportName } from 'petshop-frontend-presentation/reports';
import { ReportGet } from 'petshop-shared-api';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { screenOf, sessionOf, startPetshop } from './harness';

afterEach(() => vi.restoreAllMocks());

const tree = { id: 'raiz', name: 'Catálogo', value: 1000, children: [{ id: 'c1', name: 'Rações', value: 1000 }] };

/** Respostas de teste por relatório. */
function answer(name: ReportName, extra: Record<string, string | number>): unknown {
  switch (name) {
    case 'vendas-por-unidade':
      return {
        columns: [
          { key: 'date', label: 'Dia' },
          { key: 'u1', label: 'São Paulo' },
        ],
        rows: [{ date: '2026-12-04', u1: 250_000 }],
      };
    case 'vendas-por-forma':
      return {
        columns: [],
        rows: [
          { method: 'pix', label: 'Pix', value: 30_000 },
          { method: 'fiado', label: 'Fiado', value: 0 },
        ],
      };
    case 'vendas-por-vendedor':
      return {
        columns: [],
        rows: [
          { seller: 'Ana', value: 50_000, count: 2 },
          { seller: 'Bruno', value: 10_000, count: 9 },
        ],
      };
    case 'estados':
      return { columns: [], rows: [{ id: 'BR-SP', state: 'SP', customers: 10, revenue: 99_900 }] };
    case 'comprados-juntos': {
      const center = Number(extra['produto'] ?? 7);
      return {
        nodes: [
          { id: center, name: `P${center}`, center: true },
          { id: 8, name: 'Areia', center: false },
        ],
        links: [{ source: center, target: 8, weight: 3 }],
      };
    }
    default:
      return { tree };
  }
}

/** Os relatórios como função (nome, unidade, período e o produto, se houver), que os testes espionam; a ação `ReportGet` a chama. */
const reportsApi = {
  load: async (name: ReportName, _unit: number | null, _period: string, extra: Record<string, string | number> = {}): Promise<unknown> => answer(name, extra),
};

async function start(location: string) {
  const load = vi.spyOn(reportsApi, 'load');
  vi.spyOn(ReportGet.prototype, 'run').mockImplementation(async function (this: ReportGet) {
    const unit = this.queryParams['unidade'];
    const args: [ReportName, number | null, string] = [
      this.pathParams['nome'] as ReportName,
      unit === undefined ? null : Number(unit),
      String(this.queryParams['periodo']),
    ];
    const product = this.queryParams['produto'];
    const report = await (product === undefined ? reportsApi.load(...args) : reportsApi.load(...args, { produto: Number(product) }));
    return { status: 200, elapsedMs: 0, report: report as ReportGet.Outcome['report'] };
  });
  const h = await startPetshop(location, { session: sessionOf('gerente') });
  return { h, load, screen: () => screenOf(h) as ReportsScope };
}

describe('relatórios', () => {
  it('partida a frio: aba e período padrão fora do endereço; a aba Vendas carrega os três relatórios', async () => {
    const { h, load, screen } = await start('/loja/relatorios');
    expect(h.history.token).toBe('/loja/relatorios');
    expect(screen().activeTab).toBe('vendas');
    expect(screen().tabs).toHaveLength(8);
    const sales = screen().body as SalesReportScope;
    expect(sales).toBeInstanceOf(SalesReportScope);
    expect(sales.loading).toBe(false);
    expect(load.mock.calls.map((call) => call[0]).sort()).toEqual(['vendas-por-forma', 'vendas-por-unidade', 'vendas-por-vendedor']);
    // a comparação entre unidades é da rede (sem unidade); as demais, da unidade da casca
    expect(load).toHaveBeenCalledWith('vendas-por-unidade', null, '30d');
    expect(load).toHaveBeenCalledWith('vendas-por-forma', 1, '30d');
    expect(sales.rows).toEqual([{ label: '04/12', u1: 2500 }]); // em reais (o eixo abrevia os milhares)
    expect(sales.methods.map((m) => m.label)).toEqual(['Pix']);
    expect(sales.sellers.map((s) => s.label)).toEqual(['Ana', 'Bruno']);
    h.release();
  });

  it('o link abre a aba como estava: métrica dos vendedores e período', async () => {
    const { h, screen } = await start('/loja/relatorios?reb=mes&rec=vendas');
    expect(h.history.token).toBe('/loja/relatorios?reb=mes&rec=vendas');
    const sales = screen().body as SalesReportScope;
    expect(sales.metric).toBe('vendas');
    expect(sales.sellers.map((s) => s.valueLabel)).toEqual(['9 vendas', '2 vendas']);
    h.release();
  });

  it('valores inválidos saem do endereço', async () => {
    const { h } = await start('/loja/relatorios?rea=xis&reb=ano&rec=lucro&ree=-4');
    expect(h.history.token).toBe('/loja/relatorios');
    h.release();
  });

  it('trocar a métrica não recarrega; só muda o endereço', async () => {
    const { h, load, screen } = await start('/loja/relatorios');
    const sales = screen().body as SalesReportScope;
    load.mockClear();
    await sales.onMetric('vendas');
    await h.settle();
    expect(h.history.token).toBe('/loja/relatorios?rec=vendas');
    expect(sales.sellers[0]!.label).toBe('Bruno');
    expect(load).not.toHaveBeenCalled();
    h.release();
  });

  it('trocar de aba não troca de face: a aba que sai deixa de publicar os seus parâmetros', async () => {
    const { h, screen } = await start('/loja/relatorios?rec=vendas');
    const reports = screen();
    await reports.onSelectTab('unidades');
    await h.settle();
    expect(screenOf(h)).toBe(reports);
    expect(h.history.token).toBe('/loja/relatorios?rea=unidades');
    const units = reports.body as UnitsReportScope;
    expect(units).toBeInstanceOf(UnitsReportScope);
    expect(units.states[0]!.revenueLabel).toMatch(/999,00/);
    await units.onMetric('tutores');
    await h.settle();
    expect(h.history.token).toBe('/loja/relatorios?rea=unidades&red=tutores');

    await reports.onSelectTab('estoque');
    await h.settle();
    expect(h.history.token).toBe('/loja/relatorios?rea=estoque');
    expect((reports.body as TreeReportScope).kind).toBe('estoque');
    expect((reports.body as TreeReportScope).tree!.children[0]!.hint).toMatch(/Rações: R\$\s10,00 \(100%\)/);
    h.release();
  });

  it('comprados juntos: clicar num produto o põe no centro, no endereço e recarrega', async () => {
    const { h, load, screen } = await start('/loja/relatorios?rea=cesta');
    const basket = screen().body as BasketReportScope;
    expect(basket.centerName).toBe('P7');
    await basket.onCenter(8);
    await h.settle();
    expect(h.history.token).toBe('/loja/relatorios?rea=cesta&ree=8');
    expect(load).toHaveBeenLastCalledWith('comprados-juntos', 1, '30d', { produto: 8 });
    expect(basket.centerName).toBe('P8');
    h.release();
  });

  it('período novo recarrega a aba ativa; voltar no histórico não recarrega o que está em mãos', async () => {
    const { h, load, screen } = await start('/loja/relatorios?rea=pets');
    load.mockClear();
    await screen().periodPicker!.onPick('7d');
    await h.settle();
    expect(h.history.token).toBe('/loja/relatorios?rea=pets&reb=7d');
    expect(load).toHaveBeenCalledWith('pets-especies', 1, '7d');
    load.mockClear();
    h.history.navigate('/loja/relatorios?rea=pets&reb=7d');
    await h.settle();
    expect(load).not.toHaveBeenCalled();
    h.release();
  });

  it('falha de carga fica na aba, sem aviso global; tentar de novo', async () => {
    const { h, load, screen } = await start('/loja/relatorios?rea=pets');
    load.mockRejectedValueOnce(new Error('Falha simulada.'));
    await screen().periodPicker!.onPick('hoje');
    await h.settle();
    const tab = screen().body as TreeReportScope;
    expect(tab.error).toBe('Falha simulada.');
    expect(h.scope.alert).toBeUndefined();
    await tab.onRetry();
    await h.settle();
    expect(tab.error).toBe('');
    expect(tab.loading).toBe(false);
    h.release();
  });
});
