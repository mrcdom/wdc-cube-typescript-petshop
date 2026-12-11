/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Scope of `/store/sales/detail` (Sale): header, items, payments, receipt and cancellation.
 */
import { Observable, observe, Scope } from 'wdc-cube';
import { t } from '../../../../../i18n/i18n';
import type { SaleItemLine } from '../sale-lines';
import type { SaleStatus } from '../sales.vocab';

/** Sale dialog (`/store/sales/detail`). */
@Observable
export class SaleDetailScope extends Scope {
  @observe() title = t('sales.detail.title');
  /** Sale number (from the address). */
  @observe() sale?: number;
  @observe() loading = false;
  /** Failure loading or cancelling. */
  @observe() error?: string;

  @observe() atLabel = '';
  @observe() unitName = '';
  @observe() sellerName = '';
  @observe() customerName = '';
  @observe() status?: SaleStatus;
  @observe() statusLabel = '';
  @observe() totalLabel = '';
  @observe() items: SaleItemLine[] = [];
  /** Payments, for display. */
  @observe() payments: string[] = [];
  /** Whoever is here can cancel this sale (manager, paid sale). */
  @observe() canCancel = false;
  @observe() cancelling = false;
  /** The receipt in HTML (whole document), when requested. */
  @observe() receiptHtml?: string;
  @observe() loadingReceipt = false;

  /** Closes the dialog (back to the list as it was). */
  onClose = Scope.ASYNC_ACTION;
  /** Cancels the sale (the view confirms first). */
  onCancelSale = Scope.ASYNC_ACTION;
  /** Shows the receipt. */
  onShowReceipt = Scope.ASYNC_ACTION;
  /** Back to the items. */
  onHideReceipt = Scope.ASYNC_ACTION;
  onRetry = Scope.ASYNC_ACTION;

  /** Header, for display ("04/12/2026 10:31 · São Paulo · vendedor Ana"). */
  get headline(): string {
    return [this.atLabel, this.unitName, this.sellerName && t('sales.detail.seller', { name: this.sellerName })].filter(Boolean).join(' · ');
  }

  /** Customer, for display. */
  get customerLabel(): string {
    return this.customerName ? t('sales.detail.customer', { name: this.customerName }) : t('sales.detail.noCustomer');
  }
}
