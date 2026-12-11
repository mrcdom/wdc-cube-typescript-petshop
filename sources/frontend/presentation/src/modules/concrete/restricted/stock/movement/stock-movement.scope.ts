/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Scope of `/store/stock/movement`: the product (chosen here or coming from the address), the kind and the
 * quantity, the balance that will remain and the product's latest movements in the unit.
 */
import { t } from '../../../../../i18n/i18n';
import { Observable, observe, Scope } from 'wdc-cube';
import { ProductPickerScope } from '../../../../../components/product-picker/product-picker.scope';
import { formatQuantity } from '../../products/catalog-format';
import { MOVEMENT_KINDS, type MovementKind } from './stock-movement.key';

/** Name of each movement kind. */
export const MOVEMENT_LABELS: Record<MovementKind, string> = {
  get in() {
    return t('stock.movement.kinds.in');
  },
  get out() {
    return t('stock.movement.kinds.out');
  },
  get adjustment() {
    return t('stock.movement.kinds.adjustment');
  },
};

/** A recent movement, ready for display. */
export interface MovementRow {
  id: number;
  at: string;
  kindLabel: string;
  /** "+12", "-3". */
  quantity: string;
  /** Outflow from the stock. */
  negative: boolean;
}

/** Stock movement dialog. */
@Observable
export class StockMovementScope extends Scope {
  @observe() title = t('stock.movement.title');
  /** Product (from the address). */
  @observe() product?: number;
  @observe() productName = '';
  @observe() sku = '';
  @observe() imageUrl = '';
  @observe() unitName = '';
  /** Quantity in stock in the unit, before the movement. */
  @observe() current = 0;
  @observe() minimum = 0;
  @observe() kind: MovementKind = 'in';
  @observe() quantityText = '';
  @observe() loading = false;
  @observe() saving = false;
  @observe() submitted = false;
  /** Save failure (stays, even if a flip fails: rule 18). */
  @observe({ kept: true }) failure?: string;
  @observe() recent: MovementRow[] = [];
  /** The product picker (when the product did not come chosen). */
  @observe() picker?: ProductPickerScope;

  readonly kinds = MOVEMENT_KINDS;
  readonly kindLabels = MOVEMENT_KINDS.map((kind) => MOVEMENT_LABELS[kind]);

  /** Picks the kind (index in {@link kinds}); the kind goes to the address. */
  onPickKind = Scope.ASYNC_ACTION_NUMBER;
  onSyncQuantity = Scope.SYNC_ACTION_STRING;
  /** Switches the product (back to the picker). */
  onChangeProduct = Scope.ASYNC_ACTION;
  onSave = Scope.ASYNC_ACTION;
  /** Closes the dialog (back to the stock). */
  onClose = Scope.ASYNC_ACTION;

  get kindIndex(): number {
    return MOVEMENT_KINDS.indexOf(this.kind);
  }

  /** The typed quantity, with the kind's sign (the adjustment accepts negatives). */
  get delta(): number | undefined {
    const text = this.quantityText.trim();
    if (!/^-?\d{1,6}$/.test(text)) return undefined;
    const value = Number(text);
    if (value === 0) return undefined;
    if (this.kind === 'adjustment') return value;
    if (value < 0) return undefined;
    return this.kind === 'out' ? -value : value;
  }

  get quantityError(): string | null {
    if (!this.submitted && !this.quantityText) return null;
    if (this.delta === undefined) return this.kind === 'adjustment' ? t('stock.movement.diffError') : t('stock.movement.quantityError');
    if (this.current + this.delta < 0) return t('stock.movement.noStock', { qty: formatQuantity(this.current) });
    return null;
  }

  /** What remains in stock after the movement. */
  get resultLabel(): string {
    const delta = this.delta;
    if (delta === undefined) return t('stock.movement.inStock', { qty: formatQuantity(this.current) });
    return `${formatQuantity(this.current)} → ${formatQuantity(this.current + delta)}`;
  }

  get quantityCaption(): string {
    return this.kind === 'adjustment' ? t('stock.movement.diffCaption') : t('stock.movement.quantityCaption');
  }

  get canSave(): boolean {
    return this.product !== undefined && !this.saving && !this.loading;
  }
}
