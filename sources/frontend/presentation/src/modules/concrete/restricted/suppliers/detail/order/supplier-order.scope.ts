/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Scope of `/store/suppliers/detail/order`: a purchase order (items, quantities, total) and the
 * status progression (draft → sent → received, which posts the stock inflow).
 */
import { Observable, observe, Scope } from 'wdc-cube';
import { t } from '../../../../../../i18n/i18n';
import { formatMoney } from '../../../../../../domain/index';
import { ProductPickerScope } from '../../../../../../components/product-picker/product-picker.scope';
import { fieldToInt } from '../../../products/catalog-format';
import { ORDER_STATUS_LABELS } from '../../supplier-format';
import type { OrderStatus } from '../../suppliers.types';

/** An order item, ready for the grid. */
export interface OrderItem {
  productId: number;
  sku: string;
  productName: string;
  quantity: number;
  /** Unit cost, in cents. */
  cost: number;
}

/** Purchase order dialog. */
@Observable
export class SupplierOrderScope extends Scope {
  @observe() title = t('suppliers.order.title');
  /** Order (from the address); `undefined` = new. */
  @observe() order?: number;
  @observe() supplierName = '';
  @observe() status: OrderStatus = 'draft';
  @observe() createdAt = '';
  @observe() unitName = '';
  @observe() items: OrderItem[] = [];
  @observe() dirty = false;
  @observe() loading = false;
  @observe() saving = false;
  /** Failure or result of the last action (stays, even if a flip fails: rule 18). */
  @observe({ kept: true }) notice?: string;
  /** Quantity of the item to add. */
  @observe() quantityText = '1';
  /** Product chosen to add. */
  @observe() pickedId?: number;
  /** The product picker (only this supplier's). */
  @observe() picker?: ProductPickerScope;

  onSyncQuantity = Scope.SYNC_ACTION_STRING;
  onAddItem = Scope.ASYNC_ACTION;
  onSetQuantity = Scope.ASYNC_ACTION_TWO<number, number>();
  onRemoveItem = Scope.ASYNC_ACTION_NUMBER;
  onSave = Scope.ASYNC_ACTION;
  onSend = Scope.ASYNC_ACTION;
  onReceive = Scope.ASYNC_ACTION;
  /** Closes the dialog (back to the record). */
  onClose = Scope.ASYNC_ACTION;

  get isNew(): boolean {
    return this.order === undefined;
  }

  /** Only the draft changes items. */
  get editable(): boolean {
    return this.status === 'draft' && !this.saving;
  }

  get number(): string {
    return this.isNew ? t('suppliers.order.newOrder') : `PC-${String(this.order).padStart(5, '0')}`;
  }

  get statusLabel(): string {
    return this.isNew ? t('suppliers.order.unsavedDraft') : ORDER_STATUS_LABELS[this.status];
  }

  get total(): number {
    return this.items.reduce((sum, item) => sum + item.quantity * item.cost, 0);
  }

  get totalLabel(): string {
    const units = this.items.reduce((sum, item) => sum + item.quantity, 0);
    return `${t('suppliers.order.units', { count: units })} · ${formatMoney(this.total)}`;
  }

  get quantity(): number | undefined {
    const value = fieldToInt(this.quantityText);
    return value !== undefined && value > 0 && value <= 100_000 ? value : undefined;
  }

  get canAdd(): boolean {
    return this.editable && this.pickedId !== undefined && this.quantity !== undefined;
  }

  get canSave(): boolean {
    return this.editable && this.items.length > 0 && (this.dirty || this.isNew);
  }

  get canSend(): boolean {
    return this.editable && this.items.length > 0;
  }

  get canReceive(): boolean {
    return this.status === 'sent' && !this.saving;
  }
}
