/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Scope of `/store/customers/list`: the filters (from the concept), the grid page and the rows.
 */
import { I18n, t } from '../../../../../i18n/i18n';
import { Observable, observe, Scope } from 'wdc-cube';
import type { SortTerm } from '../../../../../domain/index';
import { CUSTOMER_PAGE_SIZE, CUSTOMER_STATUS_CODES, CUSTOMER_STATUS_LABELS, type CustomerStatus } from '../customers-table';
import type { CustomerSituation } from 'petshop-shared-api';

/** Query request coming from the grid: order (column codes) and page (from 1). */
export interface CustomerGridQuery {
  sort: SortTerm[];
  page: number;
}

/** A row of the list (a customer), reused by identity across loads. */
@Observable
export class CustomerRowScope extends Scope {
  @observe() name = '';
  @observe() cpfLabel = '';
  @observe() phoneLabel = '';
  @observe() email = '';
  @observe() unitName = '';
  @observe() petCount = 0;
  @observe() situation: CustomerSituation = 'active';
  @observe() situationLabel = '';
  /** Cents (raw, for sorting or adding up). */
  @observe() balance = 0;
  @observe() balanceLabel = '';
  @observe() sinceLabel = '';

  /** Opens the customer record. */
  onOpen = Scope.ASYNC_ACTION;
}

/** Customers screen (`/store/customers/list`). */
@Observable
export class CustomerListScope extends Scope {
  /** What the search shows while typing (mirror of the typing). */
  @observe() searchText = '';
  /** The applied search (from the concept, in the address). */
  @observe() search?: string;
  @observe() status?: CustomerStatus;
  @observe() page = 1;
  /** Order: column codes (`name`, `since`...). */
  @observe() sort: SortTerm[] = [];
  @observe() rows: CustomerRowScope[] = [];
  /** Total of customers matching the filters. */
  @observe() total = 0;
  @observe() loading = false;
  /** Failure of the last load, for the screen (with "try again"). */
  @observe() error?: string;
  /** The profile can register customers. */
  @observe() canCreate = false;

  /** Rows per page. */
  readonly pageSize = CUSTOMER_PAGE_SIZE;

  /** Mirror of the search typing (no guard); the search goes out on its own when the typing stops. */
  onSyncSearch = Scope.SYNC_ACTION_STRING;
  /** Applies the search now (Enter). */
  onSearch = Scope.ASYNC_ACTION;
  /** Switches the situation filter (`undefined` = all). */
  onStatus = Scope.ASYNC_ACTION_ONE<CustomerStatus | undefined>();
  /** The grid asked for another order or page. */
  onQuery = Scope.ASYNC_ACTION_ONE<CustomerGridQuery>();
  /** Clears search and situation. */
  onClearFilters = Scope.ASYNC_ACTION;
  /** Tries to load again, after a failure. */
  onRetry = Scope.ASYNC_ACTION;
  /** Opens the registration of a new customer. */
  onNew = Scope.ASYNC_ACTION;

  /** The choices of the situation filter, with "All" in front. */
  get statusOptions(): { code: CustomerStatus | undefined; label: string }[] {
    return [
      { code: undefined, label: t('customers.list.allStatuses') },
      ...CUSTOMER_STATUS_CODES.map((code) => ({ code, label: CUSTOMER_STATUS_LABELS[code] })),
    ];
  }

  /** Position of the situation filter among the choices. */
  get statusIndex(): number {
    return this.status ? CUSTOMER_STATUS_CODES.indexOf(this.status) + 1 : 0;
  }

  /** There is a filter applied. */
  get filtered(): boolean {
    return !!this.search || !!this.status;
  }

  /** Summary of the count ("2.398 tutores"). */
  get countLabel(): string {
    if (this.loading && this.rows.length === 0) return t('customers.loading');
    return t('customers.list.count', { count: this.total, total: I18n.INSTANCE.number(this.total) });
  }
}
