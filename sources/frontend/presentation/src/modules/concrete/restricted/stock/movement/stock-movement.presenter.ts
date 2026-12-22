/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Presenter of `/store/stock/movement`: posts an inflow, outflow or adjustment of a product in the unit and
 * notifies the stock screen (`refresh`). The product comes from the address or is chosen here, through the product
 * picker (component, minimal shape: the chosen one is this presenter's state).
 */
import { t } from '../../../../../i18n/i18n';
import { CubePresenter, NOOP_VOID, Scope, untracked, type FlipIntent, type ScopeSlot } from 'wdc-cube';
import { ApiError, formatDateTime } from '../../../../../domain/index';
import type { RootPresenter } from '../../../../root.presenter';
import { ProductPickerPresenter } from '../../../../../components/product-picker/product-picker.presenter';
import type { RestrictedPresenter } from '../../restricted.presenter';
import { ProductGet, ProductImageGet, StockMovementCreate, StockMovementQuery } from 'petshop-shared-api';
import { apiSession } from '../../../../../infra/index';
import { StockKeys } from '../stock.key';
import type { StockPresenter } from '../stock.presenter';
import { MOVEMENT_KINDS, StockMovementKeys } from './stock-movement.key';
import { MOVEMENT_LABELS, StockMovementScope } from './stock-movement.scope';

/** Stock movement dialog. */
export class StockMovementPresenter extends CubePresenter<RootPresenter, StockMovementScope> {
  /** A field, not only in the keys: read from the keys in applyParameters, but release() needs it to remove the dialog. */
  private dialogSlot: ScopeSlot = NOOP_VOID;
  private screen: StockPresenter | undefined;
  private shell: RestrictedPresenter | undefined;
  private pending = 0;
  /** The unit of the balance at hand (in the journal: a failed flip gives it back). */
  private readonly loadedUnit = Scope.property<number | undefined>(this.scope, undefined);
  private readonly picker = new ProductPickerPresenter(
    this,
    (id: number) => this.onPickProduct(id),
    () => ({ unitId: this.shell?.unitId, includeInactive: true }),
  );

  constructor(app: RootPresenter) {
    // outside the journal: see NEW_SCOPE_NOTE in modules/links.ts
    super(
      app,
      untracked(() => new StockMovementScope()),
    );
  }

  override release(): void {
    // without this, the dialog stays drawn after leaving the path (rule 12); but only if the slot
    // is still its own: from one dialog to another, the new one already holds it when this one leaves (see modules/links.ts)
    if (this.app.scope.dialog === this.scope) this.dialogSlot(undefined);
    super.release();
  }

  override async applyParameters(intent: FlipIntent, initialization: boolean, _last: boolean): Promise<boolean> {
    const keys = new StockMovementKeys(this.app, intent);
    // on every call: the level above decides the slot and the owners (rule 1)
    this.dialogSlot = keys.dialogSlot;
    this.screen = keys.screen;
    this.shell = keys.owner;
    if (initialization) {
      const scope = this.scope;
      scope.picker = this.picker.scope; // the component's scope, only once
      scope.onPickKind = this.action(this.onPickKind);
      scope.onSyncQuantity = (text) => untracked(() => (scope.quantityText = text));
      scope.onChangeProduct = this.action(this.onChangeProduct);
      scope.onSave = this.action(this.onSave);
      scope.onClose = this.action(this.onClose);
    }
    const product = keys.product;
    this.scope.kind = keys.kind;
    this.scope.unitName = this.app.session?.units.find((unit) => unit.id === this.shell?.unitId)?.name ?? '';
    const unitId = this.shell?.unitId;
    if (product !== this.scope.product || unitId !== this.loadedUnit()) {
      // a new product, or the shell switched the unit: the balance and the movements belong to the unit
      this.loadedUnit(unitId);
      this.scope.product = product;
      this.picker.show(product);
      if (product !== undefined) this.afterCommit(() => this.load(product));
    }
    this.dialogSlot(this.scope);
    return true;
  }

  override publishParameters(intent: FlipIntent): void {
    const keys = new StockMovementKeys(this.app, intent);
    keys.product = this.scope.product;
    keys.kind = this.scope.kind;
  }

  /** The kind is a parameter (`emb`): changes the state and the address, no flip (rule 7). */
  protected async onPickKind(index: number): Promise<void> {
    const kind = MOVEMENT_KINDS[index];
    if (kind === undefined || kind === this.scope.kind) return;
    this.scope.kind = kind;
    this.updateHistory();
  }

  protected async onChangeProduct(): Promise<void> {
    this.scope.product = undefined;
    this.picker.show(undefined);
    this.updateHistory();
  }

  protected async onSave(): Promise<void> {
    const scope = this.scope;
    const unitId = this.shell?.unitId;
    scope.submitted = true;
    if (scope.product === undefined || unitId === undefined || scope.quantityError !== null || scope.delta === undefined) return;
    scope.saving = true;
    scope.failure = undefined;
    try {
      const delta = scope.delta;
      await new StockMovementCreate({
        fields: { unitId, productId: scope.product, kind: scope.kind, quantity: scope.kind === 'adjustment' ? delta : Math.abs(delta) },
      }).run(apiSession());
      this.screen?.refresh(); // whoever changes the data notifies the list's owner (rule 17)
      await new StockKeys(this.app).flip({ replace: true }); // saved: in place of the dialog
    } catch (caught) {
      if (caught instanceof ApiError && caught.status >= 400 && caught.status < 500) scope.failure = caught.message;
      else throw caught;
    } finally {
      scope.saving = false;
    }
  }

  /** Back to the stock, as it is (cancelling notifies nobody). */
  protected async onClose(): Promise<void> {
    await new StockKeys(this.app).flip({ replace: true }); // closing: in place of the dialog, as Back would
  }

  /** The user picked a product in the picker. */
  protected async onPickProduct(id: number): Promise<void> {
    if (id === this.scope.product) return;
    this.scope.product = id;
    this.picker.show(id);
    this.updateHistory(); // same place: the product is a parameter
    this.load(id);
  }

  private load(productId: number): void {
    const unitId = this.shell?.unitId;
    if (unitId === undefined) return;
    const token = ++this.pending;
    this.scope.loading = true;
    void this.deliver(
      Promise.all([
        new ProductGet({ id: productId }).run(apiSession()).then((o) => o.product),
        new StockMovementQuery({ unit: unitId, product: productId }).run(apiSession()).then((o) => o.movements),
      ]),
      ([detail, movements]) => {
        if (token !== this.pending) return;
        const level = detail.levels.find((l) => l.unitId === unitId);
        const scope = this.scope;
        scope.productName = detail.name;
        scope.sku = detail.sku;
        scope.imageUrl = new ProductImageGet({ id: detail.id }).url(apiSession());
        scope.current = level?.quantity ?? 0;
        scope.minimum = level?.minimum ?? 0;
        scope.recent = movements.slice(0, 6).map((m) => ({
          id: m.id,
          at: formatDateTime(m.at),
          kindLabel: MOVEMENT_LABELS[m.kind],
          quantity: m.quantity > 0 ? `+${m.quantity}` : String(m.quantity),
          negative: m.quantity < 0,
        }));
        scope.loading = false;
      },
      (caught) => {
        if (token !== this.pending) return;
        this.scope.loading = false;
        if (caught instanceof ApiError && caught.status === 404) {
          this.scope.failure = t('stock.movement.notFound', { id: String(productId) });
          this.scope.product = undefined;
          this.picker.show(undefined);
          this.updateHistory({ replace: true }); // the unknown product leaves the address, in place
          return;
        }
        this.app.unexpected(t('stock.movement.loadFailed'), caught);
      },
    );
  }
}
