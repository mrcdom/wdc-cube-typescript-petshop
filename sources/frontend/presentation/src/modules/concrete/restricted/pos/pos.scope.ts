/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Scope of `/store/pos` (POS): the cart (draft on the server), the search, the shortcuts and the customer.
 */
import { Observable, observe, Scope } from 'wdc-cube';
import { formatMoney, SIZES, type AnimalSize } from '../../../../domain/index';
import { t } from '../../../../i18n/i18n';
import type { CustomerPickerScope } from '../../../../components/index';
import type { SaleItemLine } from '../sales/sale-lines';
import type { SearchHit, ShortcutLine } from './pos-lines';
import { SIZE_SHORT_LABELS } from '../pets/pet-vocabulary';

/** POS screen (`/store/pos`). */
@Observable
export class PosScope extends Scope {
  @observe() title = t('sections.pos');
  /** Draft sale (from the address); without it, the cart is empty and nothing exists on the server. */
  @observe() sale?: number;
  @observe() loading = false;
  /** Failure loading the cart. */
  @observe() error?: string;
  /** Notice to the cashier (sale from the address already finished, failure changing the cart). */
  @observe() notice = '';
  /** Gravando o carrinho. */
  @observe() busy = false;

  /** Customer picker (component; the customer is this screen's state). */
  @observe() customerPicker?: CustomerPickerScope;
  @observe() customerId?: number;
  @observe() customerName = '';

  /** Search text (mirror). */
  @observe() search = '';
  @observe() searching = false;
  @observe() results: SearchHit[] = [];
  /** Size used in the service prices. */
  @observe() size: AnimalSize = 'M';
  @observe() shortcuts: ShortcutLine[] = [];

  /** Cart items. */
  @observe() lines: SaleItemLine[] = [];
  /** Sale total (from the server), in cents. */
  @observe() total = 0;

  onSyncSearch = Scope.SYNC_ACTION_STRING;
  /** Searches the text (the view calls it when the typing stops). */
  onSearch = Scope.ASYNC_ACTION_STRING;
  /** Adds the search item to the cart (by the row key). */
  onAddHit = Scope.ASYNC_ACTION_STRING;
  /** Enter in the search: adds the first available item. */
  onAddFirst = Scope.ASYNC_ACTION;
  /** Adds the shortcut's service to the cart. */
  onAddShortcut = Scope.ASYNC_ACTION_NUMBER;
  onSelectSize = Scope.ASYNC_ACTION_NUMBER;
  /** Line edited in the grid: key, quantity and discount (in reais, like the grid field). */
  onEditLine = Scope.ASYNC_ACTION_THREE<string, number, number>();
  onRemoveLine = Scope.ASYNC_ACTION_STRING;
  onClearCustomer = Scope.ASYNC_ACTION;
  /** Discards the sale (the view confirms first). */
  onDiscard = Scope.ASYNC_ACTION;
  /** Goes to the payment. */
  onCheckout = Scope.ASYNC_ACTION;
  onRetry = Scope.ASYNC_ACTION;

  /** Sizes, for the picker. */
  get sizeOptions(): string[] {
    return SIZES.map((size) => SIZE_SHORT_LABELS[size]);
  }

  /** Position of the size in {@link sizeOptions}. */
  get sizeIndex(): number {
    return SIZES.indexOf(this.size);
  }

  /** Number of items (sum of the quantities). */
  get itemCount(): number {
    return this.lines.reduce((sum, line) => sum + line.quantity, 0);
  }

  /** Sum of prices × quantities, in cents. */
  get gross(): number {
    return this.lines.reduce((sum, line) => sum + line.price * line.quantity, 0);
  }

  /** Sum of the discounts, in cents. */
  get discounts(): number {
    return this.lines.reduce((sum, line) => sum + line.discount, 0);
  }

  get grossLabel(): string {
    return formatMoney(this.gross);
  }

  get discountsLabel(): string {
    return this.discounts ? `− ${formatMoney(this.discounts)}` : formatMoney(0);
  }

  get totalLabel(): string {
    return formatMoney(this.total);
  }

  /** Items, for display ("3 itens"). */
  get itemCountLabel(): string {
    const count = this.itemCount;
    return count === 0 ? t('pos.emptyCart') : t('pos.items', { count });
  }

  /** Sale header ("Venda nº 123" or "Nova venda"). */
  get saleLabel(): string {
    return this.sale ? t('pos.saleNumber', { id: String(this.sale) }) : t('pos.newSale');
  }

  /** Customer, for display. */
  get customerLabel(): string {
    return this.customerName ? t('pos.customer', { name: this.customerName }) : t('pos.noCustomer');
  }

  /** Can go to the payment. */
  get canCheckout(): boolean {
    return !!this.sale && this.lines.length > 0 && !this.busy && !this.loading;
  }
}
