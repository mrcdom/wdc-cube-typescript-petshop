/*
 * Partida a frio (link colado, F5) em cada place do mapa: o endereço volta igual, o scope certo é
 * publicado no lugar certo, e partir de novo do endereço publicado dá o mesmo endereço. As telas do
 * catálogo leem a resposta para validar o endereço (página, categoria), por isso têm dublês das APIs;
 * as demais partem sem servidor (o endereço não depende da resposta).
 */
import { CampaignEditorScope, CampaignsScope } from 'petshop-frontend-presentation/campaigns';
import { CashClosingScope, CashScope, CashWithdrawalScope } from 'petshop-frontend-presentation/cash';
import { BreedsScope } from 'petshop-frontend-presentation/breeds';
import { CustomerDeleteScope, CustomerDetailScope, CustomerListScope, CustomerNewScope } from 'petshop-frontend-presentation/customers';
import { DashboardScope } from 'petshop-frontend-presentation/dashboard';
import { PetRecordScope } from 'petshop-frontend-presentation/pet-record';
import { PetListScope } from 'petshop-frontend-presentation/pets';
import { PosPaymentScope, PosReceiptScope, PosScope } from 'petshop-frontend-presentation/pos';
import { ProductCategoriesScope, ProductDetailScope, ProductImportScope, ProductListScope } from 'petshop-frontend-presentation/products';
import { ReportsScope } from 'petshop-frontend-presentation/reports';
import { RestrictedScope } from 'petshop-frontend-presentation/restricted';
import { SaleDetailScope, SalesScope } from 'petshop-frontend-presentation/sales';
import { ScheduleNewScope, ScheduleScope, ScheduleVisitScope } from 'petshop-frontend-presentation/schedule';
import { ServiceNewScope, ServicesScope } from 'petshop-frontend-presentation/services';
import { SettingsScope, SettingsUserScope } from 'petshop-frontend-presentation/settings';
import { StockCountScope, StockMovementScope, StockScope } from 'petshop-frontend-presentation/stock';
import { SupplierDetailScope, SupplierListScope, SupplierOrderScope } from 'petshop-frontend-presentation/suppliers';
import { TourScope } from 'petshop-frontend-presentation/tour';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Scope } from 'wdc-cube';
import { mockProducts, mockServices, mockStock, mockSuppliers } from './catalog.fixture';
import { screenOf, sessionOf, startPetshop, type Harness } from './harness';
import { DAY, serve, visit } from './schedule.fixture';

beforeEach(() => {
  mockProducts();
  mockServices();
  mockStock();
  mockSuppliers();
});

afterEach(() => vi.restoreAllMocks());

type ScopeClass = abstract new (...args: never[]) => Scope;

/** [endereço, tela no corpo da casca, diálogo (ou undefined)]. */
const CASES: [string, ScopeClass, ScopeClass | undefined][] = [
  ['/store/dashboard?pna=month&pnb=schedule,sales', DashboardScope, undefined],
  ['/store/schedule?aga=2026-12-04&agb=week&agc=3&agd=bath', ScheduleScope, undefined],
  // o assistente não agenda no passado: o início é sempre uma data futura
  [`/store/schedule/new?ana=2&anb=10&anc=20&and=1,2&ane=${DAY}T09:30`, ScheduleScope, ScheduleNewScope],
  ['/store/schedule/visit?ata=5', ScheduleScope, ScheduleVisitScope],
  ['/store/customers/list?cla=ana&clb=3&clc=name:asc&cld=active', CustomerListScope, undefined],
  ['/store/customers/list/new', CustomerListScope, CustomerNewScope],
  ['/store/customers/detail?cfa=7&cfb=pets', CustomerDetailScope, undefined],
  ['/store/customers/detail/delete?cfa=7', CustomerDetailScope, CustomerDeleteScope],
  ['/store/pets/list?pea=rex&peb=dog&pec=L&ped=2&pee=grid', PetListScope, undefined],
  ['/store/pets/detail?pfa=12&pfb=vaccines', PetRecordScope, undefined],
  ['/store/services?sva=bath', ServicesScope, undefined],
  ['/store/services/new', ServicesScope, ServiceNewScope],
  ['/store/products/list?pra=racao&prb=2&prc=gatos,filhote&prd=10..99.9&pre=low&prf=2&prg=50&prh=price:desc', ProductListScope, undefined],
  ['/store/products/list/import', ProductListScope, ProductImportScope],
  ['/store/products/detail?pda=33&pdb=stock', ProductDetailScope, undefined],
  ['/store/products/categories?pca=4', ProductCategoriesScope, undefined],
  ['/store/stock?esa=supplier&esb=1', StockScope, undefined],
  ['/store/stock/movement?ema=33&emb=out', StockScope, StockMovementScope],
  ['/store/stock/count?eia=4', StockScope, StockCountScope],
  ['/store/pos?pva=15', PosScope, undefined],
  ['/store/pos/payment?pva=15&pga=pix', PosScope, PosPaymentScope],
  ['/store/pos/receipt?pza=15', PosScope, PosReceiptScope],
  ['/store/sales?vda=month&vdb=2&vdc=credit&vdd=2&vde=total:desc', SalesScope, undefined],
  ['/store/sales/detail?vta=15', SalesScope, SaleDetailScope],
  ['/store/cash?cxa=2026-12-04', CashScope, undefined],
  ['/store/cash/closing?cza=3', CashScope, CashClosingScope],
  ['/store/cash/withdrawal', CashScope, CashWithdrawalScope],
  ['/store/suppliers/list?foa=pet&fob=2', SupplierListScope, undefined],
  ['/store/suppliers/detail?ffa=8', SupplierDetailScope, undefined],
  ['/store/suppliers/detail/order?ffa=8&fpa=5', SupplierDetailScope, SupplierOrderScope],
  ['/store/campaigns?cma=draft', CampaignsScope, undefined],
  ['/store/campaigns/editor?eda=3&edb=audience', CampaignsScope, CampaignEditorScope],
  // os padrões (aba vendas, métrica receita) ficam fora do endereço; cada aba publica só o seu
  ['/store/reports?reb=month&rec=sales', ReportsScope, undefined],
  ['/store/reports?rea=units&reb=7d&red=customers', ReportsScope, undefined],
  ['/store/breeds?rca=9', BreedsScope, undefined],
  ['/store/settings?cga=users', SettingsScope, undefined],
  ['/store/settings/user?usa=3', SettingsScope, SettingsUserScope],
];

async function start(location: string): Promise<Harness> {
  return startPetshop(location, { session: sessionOf('manager') });
}

describe('partida a frio em cada place', () => {
  it.each(CASES)('%s', async (location, Screen, Dialog) => {
    const h = await start(location);
    expect(h.history.token).toBe(location);
    expect(h.scope.body).toBeInstanceOf(RestrictedScope);
    expect(screenOf(h)).toBeInstanceOf(Screen);
    if (Dialog) expect(h.scope.dialog).toBeInstanceOf(Dialog);
    else expect(h.scope.dialog).toBeUndefined();
    h.release();

    // F5: partir do endereço publicado dá o mesmo endereço
    const again = await start(h.history.token);
    expect(again.history.token).toBe(location);
    again.release();
  });

  it('a ficha do pet sob a ficha do tutor desenha-se dentro da ficha', async () => {
    const h = await start('/store/customers/detail/pet?cfa=7&cpa=12&cpb=vaccines');
    expect(h.history.token).toBe('/store/customers/detail/pet?cfa=7&cpa=12&cpb=vaccines');
    const detail = screenOf(h) as CustomerDetailScope;
    expect(detail).toBeInstanceOf(CustomerDetailScope);
    const record = detail.child as PetRecordScope;
    expect(record).toBeInstanceOf(PetRecordScope);
    expect(record.petId).toBe(12);
    expect(record.origin).toBe('Ficha do tutor');

    await record.onBack();
    await h.settle();
    // de volta à ficha, na aba de onde se abre um pet
    expect(h.history.token).toBe('/store/customers/detail?cfa=7&cfb=pets');
    expect(detail.child).toBeUndefined();
    h.release();
  });

  it('menu aberto ou recolhido: preferência no localStorage, fora do endereço', async () => {
    const stored = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => stored.get(key) ?? null,
      setItem: (key: string, value: string) => void stored.set(key, value),
      removeItem: (key: string) => void stored.delete(key),
    });
    try {
      const h = await start('/store/dashboard');
      const shell = h.scope.body as RestrictedScope;
      expect(shell.menuExpanded).toBe(true);
      await shell.onToggleMenu();
      await h.settle();
      expect(shell.menuExpanded).toBe(false);
      expect(stored.get('petshop:menu')).toBe('collapsed');
      expect(h.history.token).toBe('/store/dashboard');
      h.release();
      // uma casca nova (F5, outro login) abre recolhida
      const again = await start('/store/dashboard');
      expect((again.scope.body as RestrictedScope).menuExpanded).toBe(false);
      await (again.scope.body as RestrictedScope).onToggleMenu();
      expect(stored.has('petshop:menu')).toBe(false);
      again.release();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('o tour é um diálogo da casca sobre a tela atual; fechar deixa a tela como estava', async () => {
    const h = await start('/store/dashboard');
    const panel = screenOf(h);
    expect(panel).toBeDefined();
    await (h.scope.body as RestrictedScope).onOpenTour();
    await h.settle();
    expect(h.history.token).toBe('/store/dashboard?ljc=1');
    expect(h.scope.dialog).toBeInstanceOf(TourScope);
    // a tela de trás é a mesma, viva
    expect(screenOf(h)).toBe(panel);
    await (h.scope.dialog as TourScope).onClose();
    await h.settle();
    expect(h.history.token).toBe('/store/dashboard');
    expect(h.scope.dialog).toBeUndefined();
    expect(screenOf(h)).toBe(panel);
    h.release();
  });
});

describe('o endereço é entrada de fora', () => {
  it.each([
    ['/store/schedule?aga=2026-02-31&agb=month&agc=-3&agd=BANHO!', '/store/schedule'],
    ['/store/customers/list?clb=0&clc=name:cima,x', '/store/customers/list'],
    ['/store/customers/list?clb=123456', '/store/customers/list?clb=10000'],
    ['/store/customers/list?clb=999999999', '/store/customers/list'],
    ['/store/products/list?prd=9..1&prg=30&prc=a,a,B', '/store/products/list?prc=a'],
    // passo além do alcançável volta ao primeiro (fora do endereço); serviços sem repetição nem zero
    ['/store/schedule/new?ana=99&and=0,3,3', '/store/schedule/new?and=3'],
    ['/store/pos/payment?pga=cheque', '/store/pos/payment'],
  ])('%s → %s', async (location, token) => {
    const h = await start(location);
    expect(h.history.token).toBe(token);
    h.release();
  });

  it('perfil sem a seção (recepção) não entra no catálogo', async () => {
    const h = await startPetshop('/store/products/list?prb=2', { session: sessionOf('receptionist') });
    expect(h.history.token).toBe('/store/schedule');
    h.release();
  });

  it('parar num conceito leva à lista, com os parâmetros do conceito', async () => {
    const h = await start('/store/customers?cla=ana');
    expect(h.history.token).toBe('/store/customers/list?cla=ana');
    expect((screenOf(h) as CustomerListScope).search).toBe('ana');
    h.release();
  });
});

describe('navegação', () => {
  it('abrir e fechar um diálogo não refaz a tela de baixo', async () => {
    const h = await start('/store/schedule?aga=2026-12-04');
    const schedule = screenOf(h) as ScheduleScope;
    await schedule.onNew();
    await h.settle();
    expect(h.history.token).toBe('/store/schedule/new?aga=2026-12-04');
    const dialog = h.scope.dialog as ScheduleNewScope;
    expect(dialog).toBeInstanceOf(ScheduleNewScope);
    expect(screenOf(h)).toBe(schedule);

    await dialog.onClose();
    await h.settle();
    expect(h.history.token).toBe('/store/schedule?aga=2026-12-04');
    expect(h.scope.dialog).toBeUndefined();
    expect(screenOf(h)).toBe(schedule);
    h.release();
  });

  it('voltar e avançar (o histórico) refazem a composição de cada endereço', async () => {
    const h = await start('/store/dashboard');
    h.history.navigate('/store/sales/detail?vta=3');
    await h.settle();
    expect(screenOf(h)).toBeInstanceOf(SalesScope);
    expect((h.scope.dialog as SaleDetailScope).sale).toBe(3);

    h.history.navigate('/store/dashboard');
    await h.settle();
    expect(screenOf(h)).toBeInstanceOf(DashboardScope);
    expect(h.scope.dialog).toBeUndefined();
    h.release();
  });
  // da lista à ficha e de volta (o conceito guarda o filtro): customers.test.ts, com a API em processo
});

describe('flip que falha', () => {
  it('volta exatamente, e o scope criado no flip não perde os valores iniciais (NEW_SCOPE_NOTE)', async () => {
    const { ScheduleVisitPresenter } = await import('petshop-frontend-presentation/schedule');
    serve([visit(1, `${DAY}T09:00`, `${DAY}T10:00`, 11)]);
    const h = await start(`/store/schedule?aga=${DAY}`);
    const schedule = screenOf(h) as ScheduleScope;
    const card = schedule.columns.flatMap((column) => column.cards)[0];
    expect(card).toBeDefined();
    let created: ScheduleVisitScope | undefined;
    const original = ScheduleVisitPresenter.prototype.applyParameters;
    vi.spyOn(ScheduleVisitPresenter.prototype, 'applyParameters').mockImplementation(async function (
      this: InstanceType<typeof ScheduleVisitPresenter>,
      ...args: Parameters<typeof original>
    ) {
      await original.apply(this, args);
      created = this.scope;
      throw new Error('falha simulada');
    });
    await expect(card!.onOpen()).resolves.toBeUndefined();
    const [error] = h.takeErrors();
    expect(String((error?.error as Error | undefined)?.message)).toContain('falha simulada');
    await h.settle();
    expect(h.history.token).toBe(`/store/schedule?aga=${DAY}`);
    expect(h.scope.dialog).toBeUndefined();
    expect(screenOf(h)).toBe(schedule);
    // a view que chegou a desenhar o diálogo continua lendo textos, não `undefined`
    expect(created?.title).toBe('Atendimento');
    h.release();
  });
});

describe('de um diálogo a outro', () => {
  it.each([
    ['/store/stock/movement?ema=33', '/store/stock/count?eia=4', StockCountScope],
    ['/store/pos/payment?pga=pix', '/store/pos/receipt?pza=15', PosReceiptScope],
    ['/store/settings/user?usa=3', '/store/settings?ljc=2', TourScope],
  ] as const)('%s → %s: o novo fica aberto', async (from, to, Dialog) => {
    const h = await start(from);
    h.history.navigate(to);
    await h.settle();
    expect(h.scope.dialog).toBeInstanceOf(Dialog);
    h.release();
  });

  it('da ficha do pet ao diálogo de excluir, a ficha do pet sai de dentro da ficha do tutor', async () => {
    const h = await start('/store/customers/detail/pet?cfa=7&cpa=12');
    const detail = screenOf(h) as CustomerDetailScope;
    expect(detail.child).toBeInstanceOf(PetRecordScope);
    h.history.navigate('/store/customers/detail/delete?cfa=7');
    await h.settle();
    expect(detail.child).toBeUndefined();
    expect(h.scope.dialog).toBeInstanceOf(CustomerDeleteScope);
    h.release();
  });
});
