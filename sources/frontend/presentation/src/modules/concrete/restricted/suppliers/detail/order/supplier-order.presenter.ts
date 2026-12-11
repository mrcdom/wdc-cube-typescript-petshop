/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Presenter de `/store/suppliers/detail/order`: monta o pedido de compra (produtos do fornecedor,
 * pelo seletor de produto), grava o rascunho, envia e recebe (a entrada no estoque é do servidor).
 * Depois de gravar, avisa a ficha (`refreshOrders`); fechar sem gravar não avisa ninguém.
 */
import { CubePresenter, NOOP_VOID, Scope, untracked, type FlipIntent, type ScopeSlot } from 'wdc-cube';
import { ApiError, formatDate } from '../../../../../../domain/index';
import { t } from '../../../../../../i18n/i18n';
import { ProductPickerPresenter } from '../../../../../../components/product-picker/product-picker.presenter';
import type { RootPresenter } from '../../../../../root.presenter';
import type { RestrictedPresenter } from '../../../restricted.presenter';
import { PurchaseOrderCreate, PurchaseOrderQuery, PurchaseOrderUpdate, SupplierGet } from 'petshop-shared-api';
import { apiSession } from '../../../../../../infra/index';
import type { OrderRow, OrderStatus } from '../../suppliers.types';
import { SupplierListKeys } from '../../list/supplier-list.key';
import { SupplierDetailKeys } from '../supplier-detail.key';
import type { SupplierDetailPresenter } from '../supplier-detail.presenter';
import { SupplierOrderKeys } from './supplier-order.key';
import { SupplierOrderScope, type OrderItem } from './supplier-order.scope';

/** Diálogo do pedido de compra. */
export class SupplierOrderPresenter extends CubePresenter<RootPresenter, SupplierOrderScope> {
  /** A field, not only in the keys: read from the keys in applyParameters, but release() needs it to remove the dialog. */
  private dialogSlot: ScopeSlot = NOOP_VOID;
  private screen: SupplierDetailPresenter | undefined;
  private shell: RestrictedPresenter | undefined;
  // do endereço (o fornecedor da ficha): no diário, um flip que falha o devolve (regra 18)
  private readonly supplier = Scope.property<number | undefined>(this.scope, undefined);
  private pending = 0;
  private loadedFor: string | undefined;
  private readonly picker = new ProductPickerPresenter(
    this,
    (id: number) => this.onPickProduct(id),
    () => ({ supplierId: this.supplier(), unitId: this.shell?.unitId }),
  );

  constructor(app: RootPresenter) {
    // outside the journal: see NEW_SCOPE_NOTE in modules/links.ts
    super(
      app,
      untracked(() => new SupplierOrderScope()),
    );
  }

  override release(): void {
    // without this, the dialog stays drawn after leaving the path (rule 12); but only if the slot
    // is still its own: from one dialog to another, the new one already holds it when this one leaves (see modules/links.ts)
    if (this.app.scope.dialog === this.scope) this.dialogSlot(undefined);
    super.release();
  }

  override async applyParameters(intent: FlipIntent, initialization: boolean, _last: boolean): Promise<boolean> {
    const keys = new SupplierOrderKeys(this.app, intent);
    // on every call: the level above decides the slot and the owners (rule 1)
    this.dialogSlot = keys.dialogSlot;
    this.screen = keys.screen;
    this.shell = keys.owner;
    this.supplier(keys.supplier);
    if (keys.supplier === undefined) {
      // pedido sem fornecedor não existe: vai à lista (com a intenção em trânsito, regra 11)
      await this.app.flipToIntent(intent.redirect(SupplierListKeys.place));
      return false;
    }
    if (initialization) {
      const scope = this.scope;
      scope.picker = this.picker.scope; // o scope do componente, uma vez só
      this.picker.scope.caption = t('suppliers.order.pickerCaption');
      scope.onSyncQuantity = (text) => untracked(() => (scope.quantityText = text));
      scope.onAddItem = this.action(this.onAddItem);
      scope.onSetQuantity = this.action(this.onSetQuantity);
      scope.onRemoveItem = this.action(this.onRemoveItem);
      scope.onSave = this.action(this.onSave);
      scope.onSend = this.action(this.onSend);
      scope.onReceive = this.action(this.onReceive);
      scope.onClose = this.action(this.onClose);
    }
    this.scope.order = keys.order;
    this.scope.unitName = this.app.session?.units.find((unit) => unit.id === this.shell?.unitId)?.name ?? '';
    this.dialogSlot(this.scope);
    const target = `${keys.supplier}:${keys.order ?? 'new'}`;
    if (target !== this.loadedFor) this.afterCommit(() => this.load(keys.supplier!, keys.order));
    return true;
  }

  override publishParameters(intent: FlipIntent): void {
    const keys = new SupplierOrderKeys(this.app, intent);
    keys.order = this.scope.order;
  }

  protected async onPickProduct(id: number): Promise<void> {
    this.scope.pickedId = id;
    this.picker.show(id);
  }

  protected async onAddItem(): Promise<void> {
    const scope = this.scope;
    const id = scope.pickedId;
    const quantity = scope.quantity;
    if (!scope.editable || id === undefined || quantity === undefined) return;
    const row = this.picker.rowOf(id);
    const existing = scope.items.find((item) => item.productId === id);
    if (existing) {
      scope.items = scope.items.map((item) => (item.productId === id ? { ...item, quantity: item.quantity + quantity } : item));
    } else if (row) {
      scope.items = [...scope.items, { productId: id, sku: row.sku, productName: row.name, quantity, cost: row.cost }];
    } else return;
    scope.dirty = true;
    scope.pickedId = undefined;
    scope.quantityText = '1';
    this.picker.show(undefined);
  }

  protected async onSetQuantity(productId: number, quantity: number): Promise<void> {
    if (!this.scope.editable || !Number.isFinite(quantity)) return;
    const value = Math.round(quantity);
    if (value <= 0) return this.onRemoveItem(productId);
    this.scope.items = this.scope.items.map((item) => (item.productId === productId ? { ...item, quantity: Math.min(value, 100_000) } : item));
    this.scope.dirty = true;
  }

  protected async onRemoveItem(productId: number): Promise<void> {
    if (!this.scope.editable) return;
    this.scope.items = this.scope.items.filter((item) => item.productId !== productId);
    this.scope.dirty = true;
  }

  protected async onSave(): Promise<void> {
    await this.save();
  }

  protected async onSend(): Promise<void> {
    if (!(await this.save())) return;
    await this.advance('sent', t('suppliers.order.sent'));
  }

  protected async onReceive(): Promise<void> {
    await this.advance('received', t('suppliers.order.received'));
  }

  /** Volta à ficha, como ela está. */
  protected async onClose(): Promise<void> {
    await new SupplierDetailKeys(this.app).flip();
  }

  /** Grava o rascunho (cria ou troca os itens); devolve se deu certo. */
  private async save(): Promise<boolean> {
    const scope = this.scope;
    const unitId = this.shell?.unitId;
    const supplierId = this.supplier();
    if (supplierId === undefined || unitId === undefined || !scope.items.length) return false;
    if (!scope.dirty && !scope.isNew) return true;
    const items = scope.items.map((item) => ({ productId: item.productId, quantity: item.quantity, cost: item.cost }));
    scope.saving = true;
    scope.notice = undefined;
    try {
      if (scope.isNew) {
        const { order } = await new PurchaseOrderCreate().supplier(supplierId).unitId(unitId).items(items).run(apiSession());
        scope.order = order.id;
        scope.createdAt = formatDate(order.createdAt);
        this.loadedFor = `${supplierId}:${order.id}`;
        this.updateHistory(); // o pedido agora tem número: o endereço acompanha
      } else {
        await new PurchaseOrderUpdate().supplier(supplierId).order(scope.order!).items(items).run(apiSession());
      }
      scope.dirty = false;
      scope.notice = t('suppliers.order.draftSaved');
      this.screen?.refreshOrders(); // whoever changes the data notifies the list's owner (rule 17)
      return true;
    } catch (caught) {
      if (caught instanceof ApiError && caught.status >= 400 && caught.status < 500) {
        scope.notice = caught.message;
        return false;
      }
      throw caught;
    } finally {
      scope.saving = false;
    }
  }

  private async advance(status: OrderStatus, message: string): Promise<void> {
    const scope = this.scope;
    const supplierId = this.supplier();
    if (supplierId === undefined || scope.order === undefined) return;
    scope.saving = true;
    try {
      const { order } = await new PurchaseOrderUpdate().supplier(supplierId).order(scope.order).status(status).run(apiSession());
      scope.status = order.status;
      scope.notice = message;
      this.screen?.refreshOrders();
    } catch (caught) {
      if (caught instanceof ApiError && caught.status >= 400 && caught.status < 500) scope.notice = caught.message;
      else throw caught;
    } finally {
      scope.saving = false;
    }
  }

  private load(supplierId: number, orderId: number | undefined): void {
    const token = ++this.pending;
    const scope = this.scope;
    scope.loading = true;
    scope.notice = undefined;
    void this.deliver(
      Promise.all([
        new SupplierGet()
          .id(supplierId)
          .run(apiSession())
          .then((o) => o.supplier),
        orderId === undefined
          ? Promise.resolve([])
          : new PurchaseOrderQuery()
              .supplier(supplierId)
              .run(apiSession())
              .then((o) => o.orders),
      ]),
      ([supplier, orders]) => {
        if (token !== this.pending) return;
        scope.supplierName = supplier.name;
        scope.title = t('suppliers.order.titleOf', { name: supplier.name });
        const order = orderId === undefined ? undefined : orders.find((o: OrderRow) => o.id === orderId);
        if (orderId !== undefined && !order) {
          scope.notice = t('suppliers.order.notOfSupplier', { id: orderId });
          scope.order = undefined;
          this.updateHistory();
        }
        scope.status = order?.status ?? 'draft';
        scope.createdAt = order ? formatDate(order.createdAt) : '';
        scope.items = (order?.items ?? []).map((item): OrderItem => ({
          productId: item.productId,
          sku: item.sku,
          productName: item.productName,
          quantity: item.quantity,
          cost: item.cost,
        }));
        scope.dirty = false;
        scope.loading = false;
        this.loadedFor = `${supplierId}:${scope.order ?? 'new'}`;
      },
      (caught) => {
        if (token !== this.pending) return;
        scope.loading = false;
        this.app.unexpected(t('suppliers.order.openFailed'), caught);
      },
    );
  }
}
