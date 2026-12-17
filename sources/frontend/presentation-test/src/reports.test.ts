/*
 * Reports: tabs as dedicated children (the active one and its parameters in the address), period, tab switch
 * without a flip, load with token and no reload when passing through the path.
 */
import { BasketReportScope, ReportsScope, SalesReportScope, TreeReportScope, UnitsReportScope, type ReportName } from 'petshop-frontend-presentation/reports';
import { ReportGet } from 'petshop-shared-api';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { screenOf, sessionOf, startPetshop } from './harness';

afterEach(() => vi.restoreAllMocks());

const tree = { id: 'root', name: 'Catálogo', value: 1000, children: [{ id: 'c1', name: 'Rações', value: 1000 }] };

/** Test responses per report. */
function answer(name: ReportName, extra: Record<string, string | number>): unknown {
  switch (name) {
    case 'sales-by-unit':
      return {
        columns: [
          { key: 'date', label: 'Dia' },
          { key: 'u1', label: 'São Paulo' },
        ],
        rows: [{ date: '2026-12-04', u1: 250_000 }],
      };
    case 'sales-by-method':
      return {
        columns: [],
        rows: [
          { method: 'pix', label: 'Pix', value: 30_000 },
          { method: 'on_account', label: 'Fiado', value: 0 },
        ],
      };
    case 'sales-by-seller':
      return {
        columns: [],
        rows: [
          { seller: 'Ana', value: 50_000, count: 2 },
          { seller: 'Bruno', value: 10_000, count: 9 },
        ],
      };
    case 'states':
      return { columns: [], rows: [{ id: 'BR-SP', state: 'SP', customers: 10, revenue: 99_900 }] };
    case 'bought-together': {
      const center = Number(extra['product'] ?? 7);
      return {
        nodes: [
          { id: center, name: `P${center}`, center: true },
          { id: 8, name: 'Areia', center: false },
        ],
        links: [{ source: center, target: 8, weight: 3 }],
      };
    }
    case 'top-products':
      return {
        tree: {
          id: 'root',
          name: 'Mais vendidos por categoria',
          value: 5000,
          children: [
            {
              id: 'c1',
              name: 'Cães · 12 clientes',
              value: 4000,
              children: [
                { id: 'p7', name: 'Ração', value: 3000 },
                { id: 'p8', name: 'Coleira', value: 500 },
              ],
            },
            { id: 'c2', name: 'Gatos · 3 clientes', value: 1000, children: [{ id: 'p9', name: 'Areia', value: 1000 }] },
          ],
        },
      };
    default:
      return { tree };
  }
}

/** The reports as a function (name, unit, period and the product, if any), which the tests spy on; the `ReportGet` action calls it. */
const reportsApi = {
  load: async (name: ReportName, _unit: number | null, _period: string, extra: Record<string, string | number> = {}): Promise<unknown> => answer(name, extra),
};

async function start(location: string) {
  const load = vi.spyOn(reportsApi, 'load');
  vi.spyOn(ReportGet.prototype, 'remote').mockImplementation(async function (this: ReportGet) {
    const args: [ReportName, number | null, string] = [this.name, this.unit ?? null, String(this.period)];
    const product = this.product;
    const report = await (product === undefined ? reportsApi.load(...args) : reportsApi.load(...args, { product }));
    return { status: 200, elapsedMs: 0, report: report as ReportGet.Outcome['report'] };
  });
  const h = await startPetshop(location, { session: sessionOf('manager') });
  return { h, load, screen: () => screenOf(h) as ReportsScope };
}

describe('reports', () => {
  it('cold start: default tab and period out of the address; the Sales tab loads the three reports', async () => {
    const { h, load, screen } = await start('/store/reports');
    expect(h.history.token).toBe('/store/reports');
    expect(screen().activeTab).toBe('sales');
    expect(screen().tabs).toHaveLength(9);
    const sales = screen().body as SalesReportScope;
    expect(sales).toBeInstanceOf(SalesReportScope);
    expect(sales.loading).toBe(false);
    expect(load.mock.calls.map((call) => call[0]).sort()).toEqual(['sales-by-method', 'sales-by-seller', 'sales-by-unit']);
    // the comparison between units is network-wide (no unit); the others, the shell's unit
    expect(load).toHaveBeenCalledWith('sales-by-unit', null, '30d');
    expect(load).toHaveBeenCalledWith('sales-by-method', 1, '30d');
    expect(sales.rows).toEqual([{ label: '04/12', u1: 2500 }]); // in reais (the axis abbreviates thousands)
    expect(sales.methods.map((m) => m.label)).toEqual(['Pix']);
    expect(sales.sellers.map((s) => s.label)).toEqual(['Ana', 'Bruno']);
    h.release();
  });

  it('the link opens the tab as it was: sellers metric and period', async () => {
    const { h, screen } = await start('/store/reports?reb=month&rec=sales');
    expect(h.history.token).toBe('/store/reports?reb=month&rec=sales');
    const sales = screen().body as SalesReportScope;
    expect(sales.metric).toBe('sales');
    expect(sales.sellers.map((s) => s.valueLabel)).toEqual(['9 vendas', '2 vendas']);
    h.release();
  });

  it('invalid values leave the address', async () => {
    const { h } = await start('/store/reports?rea=bogus&reb=bogus&rec=bogus&ree=-4');
    expect(h.history.token).toBe('/store/reports');
    h.release();
  });

  it('changing the metric does not reload; it only changes the address', async () => {
    const { h, load, screen } = await start('/store/reports');
    const sales = screen().body as SalesReportScope;
    load.mockClear();
    await sales.onMetric('sales');
    await h.settle();
    expect(h.history.token).toBe('/store/reports?rec=sales');
    expect(sales.sellers[0]!.label).toBe('Bruno');
    expect(load).not.toHaveBeenCalled();
    h.release();
  });

  it('switching tabs does not change the face: the leaving tab stops publishing its parameters', async () => {
    const { h, screen } = await start('/store/reports?rec=sales');
    const reports = screen();
    await reports.onSelectTab('units');
    await h.settle();
    expect(screenOf(h)).toBe(reports);
    expect(h.history.token).toBe('/store/reports?rea=units');
    const units = reports.body as UnitsReportScope;
    expect(units).toBeInstanceOf(UnitsReportScope);
    expect(units.states[0]!.revenueLabel).toMatch(/999,00/);
    await units.onMetric('customers');
    await h.settle();
    expect(h.history.token).toBe('/store/reports?rea=units&red=customers');

    await reports.onSelectTab('stock');
    await h.settle();
    expect(h.history.token).toBe('/store/reports?rea=stock');
    expect((reports.body as TreeReportScope).kind).toBe('stock');
    expect((reports.body as TreeReportScope).tree!.children[0]!.hint).toMatch(/Rações: R\$\s10,00 \(100%\)/);
    h.release();
  });

  it('best sellers: the link opens the tab, which loads the top products within each top category', async () => {
    const { h, load, screen } = await start('/store/reports?rea=top&reb=7d');
    const top = screen().body as TreeReportScope;
    expect(top).toBeInstanceOf(TreeReportScope);
    expect(top.kind).toBe('top');
    expect(load).toHaveBeenLastCalledWith('top-products', 1, '7d');
    expect(top.caption).toMatch(/^Os 5 produtos de maior receita/);
    expect(top.totalLabel).toMatch(/R\$\s50,00/);
    expect(top.tree!.children.map((c) => c.name)).toEqual(['Cães · 12 clientes', 'Gatos · 3 clientes']);
    expect(top.tree!.children[0]!.children.map((p) => p.hint)).toEqual([
      expect.stringMatching(/^Ração: R\$\s30,00 \(60%\)$/),
      expect.stringMatching(/^Coleira: R\$\s5,00 \(10%\)$/),
    ]);
    expect(h.history.token).toBe('/store/reports?rea=top&reb=7d');
    h.release();
  });

  it('bought together: clicking a product puts it in the center, in the address, and reloads', async () => {
    const { h, load, screen } = await start('/store/reports?rea=basket');
    const basket = screen().body as BasketReportScope;
    expect(basket.centerName).toBe('P7');
    await basket.onCenter(8);
    await h.settle();
    expect(h.history.token).toBe('/store/reports?rea=basket&ree=8');
    expect(load).toHaveBeenLastCalledWith('bought-together', 1, '30d', { product: 8 });
    expect(basket.centerName).toBe('P8');
    h.release();
  });

  it('a new period reloads the active tab; going back in history does not reload what is at hand', async () => {
    const { h, load, screen } = await start('/store/reports?rea=pets');
    load.mockClear();
    await screen().periodPicker!.onPick('7d');
    await h.settle();
    expect(h.history.token).toBe('/store/reports?rea=pets&reb=7d');
    expect(load).toHaveBeenCalledWith('pets-by-species', 1, '7d');
    load.mockClear();
    h.history.navigate('/store/reports?rea=pets&reb=7d');
    await h.settle();
    expect(load).not.toHaveBeenCalled();
    h.release();
  });

  it('a load failure stays in the tab, no global notice; try again', async () => {
    const { h, load, screen } = await start('/store/reports?rea=pets');
    load.mockRejectedValueOnce(new Error('Simulated failure.'));
    await screen().periodPicker!.onPick('today');
    await h.settle();
    const tab = screen().body as TreeReportScope;
    expect(tab.error).toBe('Simulated failure.');
    expect(h.scope.alert).toBeUndefined();
    await tab.onRetry();
    await h.settle();
    expect(tab.error).toBe('');
    expect(tab.loading).toBe(false);
    h.release();
  });
});
