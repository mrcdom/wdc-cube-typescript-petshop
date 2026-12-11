/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Presenter of `/store/stock`: the unit's stock (with grouping and alerts only, from the address) and the
 * door to the movement and inventory count dialogs, which notify it after changing the stock.
 */
import { t } from '../../../../i18n/i18n';
import { CubePresenter, Scope, untracked, type FlipIntent } from 'wdc-cube';
import type { RootPresenter } from '../../../root.presenter';
import type { RestrictedPresenter } from '../restricted.presenter';
import { ProductDetailKeys } from '../products/detail/product-detail.key';
import { StockCountKeys } from './count/stock-count.key';
import { StockMovementKeys, type MovementKind } from './movement/stock-movement.key';
import { StockQuery } from 'petshop-shared-api';
import { apiSession } from '../../../../infra/index';
import type { StockRow } from './stock.types';
import { StockKeys, type StockGrouping } from './stock.key';
import { StockScope } from './stock.scope';
import { stockGridRow } from './stock-table';

/** Stock screen. */
export class StockPresenter extends CubePresenter<RootPresenter, StockScope> {
  private shell: RestrictedPresenter | undefined;
  private pending = 0;
  // the unit of the stock at hand: coming back from a dialog on the same one does not reload (rule 17)
  private loadedUnit: number | undefined;
  // the whole stock of the unit (the alerts filter is local: the totals are for the whole unit)
  private all: StockRow[] = [];
  // the filter of the rows on show (in the journal: a failed flip gives it back together with the rows)
  private readonly shownAlertsOnly = Scope.property<boolean | undefined>(this.scope, undefined);

  constructor(app: RootPresenter) {
    // outside the journal: see NEW_SCOPE_NOTE in modules/links.ts
    super(
      app,
      untracked(() => new StockScope()),
    );
  }

  override async applyParameters(intent: FlipIntent, initialization: boolean, _last: boolean): Promise<boolean> {
    const keys = new StockKeys(this.app, intent);
    // on every call: the level above decides the shell (and the slot, used straight from the keys) (rule 1)
    this.shell = keys.owner;
    if (!(await keys.owner?.allowEntry('stock', intent))) return false;
    keys.screen = this;
    if (initialization) {
      const scope = this.scope;
      scope.onGroupBy = this.action(this.onGroupBy);
      scope.onAlertsOnly = this.action(this.onAlertsOnly);
      scope.onMove = this.action(this.onMove);
      scope.onNewMovement = this.action(this.onNewMovement);
      scope.onCount = this.action(this.onCount);
      scope.onOpenProduct = this.action(this.onOpenProduct);
      scope.onRefresh = this.action(this.onRefresh);
    }
    this.scope.groupBy = keys.groupBy;
    this.scope.alertsOnly = keys.alertsOnly;
    const unitId = this.shell?.unitId;
    this.scope.unitName = this.app.session?.units.find((unit) => unit.id === unitId)?.name ?? '';
    // coming back from a dialog does not redo the rows (the grid would flicker); only a new filter redoes them
    if (this.loadedUnit === unitId && this.shownAlertsOnly() !== this.scope.alertsOnly) this.showRows();
    keys.parentSlot(this.scope);
    if (this.loadedUnit !== unitId) this.afterCommit(() => this.load());
    return true;
  }

  override publishParameters(intent: FlipIntent): void {
    const keys = new StockKeys(this.app, intent);
    keys.groupBy = this.scope.groupBy;
    keys.alertsOnly = this.scope.alertsOnly;
  }

  /** Whoever changed the stock (movement, inventory count) notifies: reloads. */
  refresh(): void {
    this.load();
  }

  protected async onGroupBy(groupBy: StockGrouping | undefined): Promise<void> {
    if (groupBy === this.scope.groupBy) return;
    this.scope.groupBy = groupBy;
    this.updateHistory(); // same place: state + updateHistory (rule 7)
  }

  protected async onAlertsOnly(alertsOnly: boolean): Promise<void> {
    if (alertsOnly === this.scope.alertsOnly) return;
    this.scope.alertsOnly = alertsOnly;
    this.showRows();
    this.updateHistory();
  }

  protected async onMove(productId: number, kind: MovementKind): Promise<void> {
    const keys = new StockMovementKeys(this.app);
    keys.product = productId;
    keys.kind = kind;
    await keys.flip();
  }

  protected async onNewMovement(): Promise<void> {
    const keys = new StockMovementKeys(this.app);
    keys.product = undefined;
    keys.kind = undefined;
    await keys.flip();
  }

  protected async onCount(): Promise<void> {
    await new StockCountKeys(this.app).flip();
  }

  protected async onOpenProduct(productId: number): Promise<void> {
    const keys = new ProductDetailKeys(this.app);
    keys.product = productId;
    keys.tab = 'stock';
    await keys.flip();
  }

  protected async onRefresh(): Promise<void> {
    this.load();
  }

  private load(): void {
    const unitId = this.shell?.unitId;
    if (unitId === undefined) return;
    const token = ++this.pending;
    this.scope.loading = true;
    void this.deliver(
      new StockQuery()
        .unit(unitId)
        .run(apiSession())
        .then((o) => o.rows),
      (rows) => {
        if (token !== this.pending) return;
        this.all = rows;
        this.loadedUnit = unitId;
        this.scope.totalValue = rows.reduce((sum, row) => sum + row.value, 0);
        this.scope.alertCount = rows.filter((row) => row.status !== 'ok').length;
        this.scope.zeroCount = rows.filter((row) => row.status === 'out_of_stock').length;
        this.scope.productCount = rows.length;
        this.showRows();
        this.scope.error = undefined;
        this.scope.loading = false;
      },
      (caught) => {
        if (token !== this.pending) return;
        this.scope.loading = false;
        this.scope.error = t('stock.loadFailed');
        this.app.unexpected(t('stock.loadFailed'), caught);
      },
    );
  }

  private showRows(): void {
    const rows = this.scope.alertsOnly ? this.all.filter((row) => row.status !== 'ok') : this.all;
    this.scope.rows = rows.map(stockGridRow);
    this.shownAlertsOnly(this.scope.alertsOnly);
  }
}
