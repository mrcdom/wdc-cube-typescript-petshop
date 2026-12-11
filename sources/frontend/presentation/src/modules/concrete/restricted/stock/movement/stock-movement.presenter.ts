/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Presenter de `/store/stock/movement`: lança entrada, saída ou ajuste de um produto na unidade e
 * avisa a tela de estoque (`refresh`). O produto vem do endereço ou é escolhido aqui, pelo seletor de
 * produto (componente, forma mínima: o escolhido é estado deste presenter).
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

/** Diálogo de movimento de estoque. */
export class StockMovementPresenter extends CubePresenter<RootPresenter, StockMovementScope> {
  /** A field, not only in the keys: read from the keys in applyParameters, but release() needs it to remove the dialog. */
  private dialogSlot: ScopeSlot = NOOP_VOID;
  private screen: StockPresenter | undefined;
  private shell: RestrictedPresenter | undefined;
  private pending = 0;
  /** A unidade do saldo em mãos (no diário: um flip que falha a devolve). */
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
      scope.picker = this.picker.scope; // o scope do componente, uma vez só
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
      // produto novo, ou a casca trocou a unidade: o saldo e os movimentos são da unidade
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

  /** O tipo é parâmetro (`emb`): muda o estado e o endereço, sem flip (regra 7). */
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
      await new StockMovementCreate()
        .unitId(unitId)
        .productId(scope.product)
        .kind(scope.kind)
        .quantity(scope.kind === 'adjustment' ? delta : Math.abs(delta))
        .run(apiSession());
      this.screen?.refresh(); // whoever changes the data notifies the list's owner (rule 17)
      await new StockKeys(this.app).flip();
    } catch (caught) {
      if (caught instanceof ApiError && caught.status >= 400 && caught.status < 500) scope.failure = caught.message;
      else throw caught;
    } finally {
      scope.saving = false;
    }
  }

  /** Volta ao estoque, como ele está (cancelar não avisa ninguém). */
  protected async onClose(): Promise<void> {
    await new StockKeys(this.app).flip();
  }

  /** O usuário escolheu um produto no seletor. */
  protected async onPickProduct(id: number): Promise<void> {
    if (id === this.scope.product) return;
    this.scope.product = id;
    this.picker.show(id);
    this.updateHistory(); // mesmo place: o produto é parâmetro
    this.load(id);
  }

  private load(productId: number): void {
    const unitId = this.shell?.unitId;
    if (unitId === undefined) return;
    const token = ++this.pending;
    this.scope.loading = true;
    void this.deliver(
      Promise.all([
        new ProductGet()
          .id(productId)
          .run(apiSession())
          .then((o) => o.product),
        new StockMovementQuery()
          .unit(unitId)
          .product(productId)
          .run(apiSession())
          .then((o) => o.movements),
      ]),
      ([detail, movements]) => {
        if (token !== this.pending) return;
        const level = detail.levels.find((l) => l.unitId === unitId);
        const scope = this.scope;
        scope.productName = detail.name;
        scope.sku = detail.sku;
        scope.imageUrl = new ProductImageGet().id(detail.id).url(apiSession());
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
          this.updateHistory();
          return;
        }
        this.app.unexpected(t('stock.movement.loadFailed'), caught);
      },
    );
  }
}
