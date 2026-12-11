/*
 * Cold start (pasted link, F5) at each place of the map: the address comes back the same, the right scope is
 * published in the right spot, and starting again from the published address gives the same address. The
 * catalog screens read the response to validate the address (page, category), so they have API test doubles;
 * the others start with no server (the address does not depend on the response).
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

/** [address, screen in the shell's body, dialog (or undefined)]. */
const CASES: [string, ScopeClass, ScopeClass | undefined][] = [
  ['/store/dashboard?pna=month&pnb=schedule,sales', DashboardScope, undefined],
  ['/store/schedule?aga=2026-12-04&agb=week&agc=3&agd=bath', ScheduleScope, undefined],
  // the wizard does not book in the past: the start is always a future date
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
  // the defaults (sales tab, revenue metric) stay out of the address; each tab publishes only its own
  ['/store/reports?reb=month&rec=sales', ReportsScope, undefined],
  ['/store/reports?rea=units&reb=7d&red=customers', ReportsScope, undefined],
  ['/store/breeds?rca=9', BreedsScope, undefined],
  ['/store/settings?cga=users', SettingsScope, undefined],
  ['/store/settings/user?usa=3', SettingsScope, SettingsUserScope],
];

async function start(location: string): Promise<Harness> {
  return startPetshop(location, { session: sessionOf('manager') });
}

describe('cold start at each place', () => {
  it.each(CASES)('%s', async (location, Screen, Dialog) => {
    const h = await start(location);
    expect(h.history.token).toBe(location);
    expect(h.scope.body).toBeInstanceOf(RestrictedScope);
    expect(screenOf(h)).toBeInstanceOf(Screen);
    if (Dialog) expect(h.scope.dialog).toBeInstanceOf(Dialog);
    else expect(h.scope.dialog).toBeUndefined();
    h.release();

    // F5: starting from the published address gives the same address
    const again = await start(h.history.token);
    expect(again.history.token).toBe(location);
    again.release();
  });

  it('the pet record under the customer record is drawn inside the record', async () => {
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
    // back to the record, on the tab a pet is opened from
    expect(h.history.token).toBe('/store/customers/detail?cfa=7&cfb=pets');
    expect(detail.child).toBeUndefined();
    h.release();
  });

  it('menu open or collapsed: a preference in localStorage, out of the address', async () => {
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
      // a new shell (F5, another sign-in) opens collapsed
      const again = await start('/store/dashboard');
      expect((again.scope.body as RestrictedScope).menuExpanded).toBe(false);
      await (again.scope.body as RestrictedScope).onToggleMenu();
      expect(stored.has('petshop:menu')).toBe(false);
      again.release();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('the tour is a shell dialog over the current screen; closing leaves the screen as it was', async () => {
    const h = await start('/store/dashboard');
    const panel = screenOf(h);
    expect(panel).toBeDefined();
    await (h.scope.body as RestrictedScope).onOpenTour();
    await h.settle();
    expect(h.history.token).toBe('/store/dashboard?ljc=1');
    expect(h.scope.dialog).toBeInstanceOf(TourScope);
    // the screen behind is the same one, alive
    expect(screenOf(h)).toBe(panel);
    await (h.scope.dialog as TourScope).onClose();
    await h.settle();
    expect(h.history.token).toBe('/store/dashboard');
    expect(h.scope.dialog).toBeUndefined();
    expect(screenOf(h)).toBe(panel);
    h.release();
  });
});

describe('the address is outside input', () => {
  it.each([
    ['/store/schedule?aga=2026-02-31&agb=month&agc=-3&agd=BATH!', '/store/schedule'],
    ['/store/customers/list?clb=0&clc=name:cima,x', '/store/customers/list'],
    ['/store/customers/list?clb=123456', '/store/customers/list?clb=10000'],
    ['/store/customers/list?clb=999999999', '/store/customers/list'],
    ['/store/products/list?prd=9..1&prg=30&prc=a,a,B', '/store/products/list?prc=a'],
    // a step beyond the reachable goes back to the first (out of the address); services without repeats or zero
    ['/store/schedule/new?ana=99&and=0,3,3', '/store/schedule/new?and=3'],
    ['/store/pos/payment?pga=cheque', '/store/pos/payment'],
  ])('%s → %s', async (location, token) => {
    const h = await start(location);
    expect(h.history.token).toBe(token);
    h.release();
  });

  it('a profile without the section (receptionist) does not enter the catalog', async () => {
    const h = await startPetshop('/store/products/list?prb=2', { session: sessionOf('receptionist') });
    expect(h.history.token).toBe('/store/schedule');
    h.release();
  });

  it('stopping at a concept leads to the list, with the concept\'s parameters', async () => {
    const h = await start('/store/customers?cla=ana');
    expect(h.history.token).toBe('/store/customers/list?cla=ana');
    expect((screenOf(h) as CustomerListScope).search).toBe('ana');
    h.release();
  });
});

describe('navigation', () => {
  it('opening and closing a dialog does not redo the screen below', async () => {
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

  it('back and forward (the history) redo the composition of each address', async () => {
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
  // from the list to the record and back (the concept keeps the filter): customers.test.ts, with the in-process API
});

describe('failing flip', () => {
  it('goes back exactly, and the scope created in the flip does not lose its initial values (NEW_SCOPE_NOTE)', async () => {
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
      throw new Error('simulated failure');
    });
    await expect(card!.onOpen()).resolves.toBeUndefined();
    const [error] = h.takeErrors();
    expect(String((error?.error as Error | undefined)?.message)).toContain('simulated failure');
    await h.settle();
    expect(h.history.token).toBe(`/store/schedule?aga=${DAY}`);
    expect(h.scope.dialog).toBeUndefined();
    expect(screenOf(h)).toBe(schedule);
    // the view that got to draw the dialog keeps reading texts, not `undefined`
    expect(created?.title).toBe('Atendimento');
    h.release();
  });
});

describe('from one dialog to another', () => {
  it.each([
    ['/store/stock/movement?ema=33', '/store/stock/count?eia=4', StockCountScope],
    ['/store/pos/payment?pga=pix', '/store/pos/receipt?pza=15', PosReceiptScope],
    ['/store/settings/user?usa=3', '/store/settings?ljc=2', TourScope],
  ] as const)('%s → %s: the new one stays open', async (from, to, Dialog) => {
    const h = await start(from);
    h.history.navigate(to);
    await h.settle();
    expect(h.scope.dialog).toBeInstanceOf(Dialog);
    h.release();
  });

  it('from the pet record to the delete dialog, the pet record leaves the customer record', async () => {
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
