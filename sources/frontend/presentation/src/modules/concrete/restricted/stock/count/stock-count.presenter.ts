/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Presenter of `/store/stock/count`: counts the products of a category (the category is an
 * address parameter; what was counted is a draft, discarded on F5), applies the adjustments of the
 * discrepancies and notifies the stock screen (`refresh`).
 */
import { I18n, t } from '../../../../../i18n/i18n';
import { CubePresenter, NOOP_VOID, untracked, type FlipIntent, type ScopeSlot } from 'wdc-cube';
import { ApiError } from '../../../../../domain/index';
import type { RootPresenter } from '../../../../root.presenter';
import type { RestrictedPresenter } from '../../restricted.presenter';
import { CategoryQuery, InventoryCreate, StockQuery } from 'petshop-shared-api';
import { apiSession } from '../../../../../infra/index';
import type { CategoryRow } from '../../products/products.types';
import type { StockRow } from '../stock.types';
import { StockKeys } from '../stock.key';
import type { StockPresenter } from '../stock.presenter';
import { StockCountKeys } from './stock-count.key';
import { StockCountScope } from './stock-count.scope';

/** Inventory count dialog. */
export class StockCountPresenter extends CubePresenter<RootPresenter, StockCountScope> {
  /** A field, not only in the keys: read from the keys in applyParameters, but release() needs it to remove the dialog. */
  private dialogSlot: ScopeSlot = NOOP_VOID;
  private screen: StockPresenter | undefined;
  private shell: RestrictedPresenter | undefined;
  private pending = 0;
  private levels: StockRow[] = [];
  // the count in progress (draft: does not go to the address)
  private counts = new Map<number, number>();
  // the category of the rows at hand
  private loadedFor: number | undefined;
  /** The unit of the count at hand (the shell may switch it with the dialog open). */
  private loadedUnit: number | undefined;

  constructor(app: RootPresenter) {
    // outside the journal: see NEW_SCOPE_NOTE in modules/links.ts
    super(
      app,
      untracked(() => new StockCountScope()),
    );
  }

  override release(): void {
    // without this, the dialog stays drawn after leaving the path (rule 12); but only if the slot
    // is still its own: from one dialog to another, the new one already holds it when this one leaves (see modules/links.ts)
    if (this.app.scope.dialog === this.scope) this.dialogSlot(undefined);
    super.release();
  }

  override async applyParameters(intent: FlipIntent, initialization: boolean, _last: boolean): Promise<boolean> {
    const keys = new StockCountKeys(this.app, intent);
    // on every call: the level above decides the slot and the owners (rule 1)
    this.dialogSlot = keys.dialogSlot;
    this.screen = keys.screen;
    this.shell = keys.owner;
    if (initialization) {
      const scope = this.scope;
      scope.onPickCategory = this.action(this.onPickCategory);
      scope.onCount = this.action(this.onCount);
      scope.onFillExpected = this.action(this.onFillExpected);
      scope.onClear = this.action(this.onClear);
      scope.onApply = this.action(this.onApply);
      scope.onClose = this.action(this.onClose);
      this.afterCommit(() => this.loadCategories());
    }
    this.scope.unitName = this.app.session?.units.find((unit) => unit.id === this.shell?.unitId)?.name ?? '';
    this.scope.category = keys.category;
    this.dialogSlot(this.scope);
    if (keys.category !== this.loadedFor || this.shell?.unitId !== this.loadedUnit) this.afterCommit(() => this.load(keys.category));
    return true;
  }

  override publishParameters(intent: FlipIntent): void {
    const keys = new StockCountKeys(this.app, intent);
    keys.category = this.scope.category;
  }

  protected async onPickCategory(index: number): Promise<void> {
    const category = this.scope.categories[index]?.id;
    if (category === this.scope.category) return;
    this.scope.category = category;
    this.updateHistory(); // same place: the category is a parameter
    this.load(category);
  }

  protected async onCount(productId: number, quantity: number | null): Promise<void> {
    const counts = new Map(this.counts);
    if (quantity === null || !Number.isFinite(quantity) || quantity < 0) counts.delete(productId);
    else counts.set(productId, Math.round(quantity));
    this.counts = counts;
    this.showRows();
  }

  protected async onFillExpected(): Promise<void> {
    const counts = new Map(this.counts);
    for (const level of this.levels) if (!counts.has(level.productId)) counts.set(level.productId, Math.max(0, level.quantity));
    this.counts = counts;
    this.showRows();
  }

  protected async onClear(): Promise<void> {
    this.counts = new Map();
    this.scope.notice = undefined;
    this.showRows();
  }

  protected async onApply(): Promise<void> {
    const unitId = this.shell?.unitId;
    const divergent = this.scope.divergent;
    if (unitId === undefined || !divergent.length) return;
    this.scope.saving = true;
    try {
      const { adjusted } = await new InventoryCreate({
        fields: { unitId, counts: [...divergent.map((row) => ({ productId: row.productId, quantity: row.counted! }))] },
      }).run(apiSession());
      this.screen?.refresh(); // whoever changes the data notifies the list's owner (rule 17)
      this.counts = new Map();
      this.loadedFor = undefined;
      this.load(this.scope.category);
      this.scope.notice = t('stock.counting.adjusted', { count: adjusted });
    } catch (caught) {
      if (caught instanceof ApiError && caught.status >= 400 && caught.status < 500) this.scope.notice = caught.message;
      else throw caught;
    } finally {
      this.scope.saving = false;
    }
  }

  /** Back to the stock, as it is. */
  protected async onClose(): Promise<void> {
    await new StockKeys(this.app).flip({ replace: true }); // closing: in place of the dialog, as Back would
  }

  private loadCategories(): void {
    void this.deliver(
      new CategoryQuery().run(apiSession()).then((o) => o.categories),
      (categories) => (this.scope.categories = categoryChoices(categories)),
      (caught) => this.app.unexpected(t('stock.counting.categoriesFailed'), caught),
    );
  }

  private load(category: number | undefined): void {
    const unitId = this.shell?.unitId;
    const token = ++this.pending;
    this.counts = new Map();
    if (category === undefined || unitId === undefined) {
      this.levels = [];
      this.loadedFor = undefined;
      this.showRows();
      return;
    }
    this.scope.loading = true;
    void this.deliver(
      new StockQuery({ unit: unitId, category }).run(apiSession()).then((o) => o.rows),
      (levels) => {
        if (token !== this.pending) return;
        this.levels = levels.sort((a, b) => I18n.INSTANCE.compare(a.productName, b.productName));
        this.loadedFor = category;
        this.loadedUnit = unitId;
        this.showRows();
        this.scope.loading = false;
      },
      (caught) => {
        if (token !== this.pending) return;
        this.scope.loading = false;
        this.app.unexpected(t('stock.counting.levelsFailed'), caught);
      },
    );
  }

  private showRows(): void {
    this.scope.rows = this.levels.map((level) => {
      const counted = this.counts.get(level.productId) ?? null;
      return {
        productId: level.productId,
        sku: level.sku,
        productName: level.productName,
        categoryName: level.categoryName,
        expected: level.quantity,
        counted,
        diff: counted === null ? null : counted - level.quantity,
        diffText: counted === null ? '' : counted - level.quantity > 0 ? `+${counted - level.quantity}` : String(counted - level.quantity),
      };
    });
  }
}

/** The categories with products, with the path in the label, in tree order. */
export function categoryChoices(categories: readonly CategoryRow[]): { id: number; label: string; count: number }[] {
  const children = new Map<number | null, CategoryRow[]>();
  for (const c of categories) children.set(c.parentId, [...(children.get(c.parentId) ?? []), c]);
  const list: { id: number; label: string; count: number }[] = [];
  const walk = (parentId: number | null, path: string[]) => {
    const kids = [...(children.get(parentId) ?? [])].sort((a, b) => I18n.INSTANCE.compare(a.name, b.name));
    for (const c of kids) {
      const label = [...path, c.name].join(' › ');
      if (c.productCount > 0) list.push({ id: c.id, label: `${label} (${c.productCount})`, count: c.productCount });
      walk(c.id, [...path, c.name]);
    }
  };
  walk(null, []);
  return list;
}
