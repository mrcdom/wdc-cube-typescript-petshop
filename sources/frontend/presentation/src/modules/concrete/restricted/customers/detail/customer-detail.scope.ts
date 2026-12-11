/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Scope of `/store/customers/detail` (Customer record): the customer header, the tabs and the inner place
 * (the pet record).
 */
import { t } from '../../../../../i18n/i18n';
import { Observable, observe, Scope } from 'wdc-cube';
import { CUSTOMER_TABS, type CustomerTab } from './customer-detail.key';
import type { CustomerSituation } from 'petshop-shared-api';

/** Label of each tab. */
export const CUSTOMER_TAB_LABELS: Record<CustomerTab, string> = {
  get data() {
    return t('customers.detail.tabs.data');
  },
  get pets() {
    return t('customers.detail.tabs.pets');
  },
  get history() {
    return t('customers.detail.tabs.history');
  },
};

/** Customer record screen (`/store/customers/detail`). */
@Observable
export class CustomerDetailScope extends Scope {
  /** Customer (from the address). */
  @observe() customer?: number;
  @observe() name = '';
  @observe() cpfLabel = '';
  @observe() phoneLabel = '';
  @observe() email = '';
  @observe() unitName = '';
  @observe() sinceLabel = '';
  @observe() situation?: CustomerSituation;
  @observe() situationLabel = '';
  /** Cents (negative: on account). */
  @observe() balance = 0;
  @observe() balanceLabel = '';
  @observe() petCount = 0;
  @observe() marketing = false;
  /** Generated portrait of the customer (initials). */
  @observe() avatarUrl = '';
  @observe() loading = false;
  /** Failure loading (or a nonexistent customer). */
  @observe() error?: string;
  /** Active tab (from the address). */
  @observe() tab: CustomerTab = 'data';
  /** The scope of the active tab. */
  @observe() tabBody?: Scope;
  /** The inner place (the pet record), when open. */
  @observe() child?: Scope;
  /** The profile can delete customers. */
  @observe() canDelete = false;

  /** Switches tabs (same place: only the address changes). */
  onSelectTab = Scope.ASYNC_ACTION_ONE<CustomerTab>();
  /** Back to the list, as it was. */
  onBack = Scope.ASYNC_ACTION;
  /** Asks for deletion (confirmation dialog). */
  onDelete = Scope.ASYNC_ACTION;
  /** Tries again, after a failure. */
  onRetry = Scope.ASYNC_ACTION;

  /** The tabs, in the bar's order. */
  get tabs(): { code: CustomerTab; label: string }[] {
    return CUSTOMER_TABS.map((code) => ({ code, label: CUSTOMER_TAB_LABELS[code] }));
  }

  /** Position of the active tab. */
  get tabIndex(): number {
    return CUSTOMER_TABS.indexOf(this.tab);
  }

  /** "Desde 03/02/2024 · São Paulo". */
  get subtitle(): string {
    return [
      this.cpfLabel,
      this.phoneLabel,
      this.unitName && t('customers.detail.unit', { name: this.unitName }),
      this.sinceLabel && t('customers.detail.since', { date: this.sinceLabel }),
    ]
      .filter(Boolean)
      .join(' · ');
  }
}
