/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Scope of `/store/suppliers/list`: the search and the server's supplier grid (page from the
 * address, controlled mode).
 */
import { Observable, observe, Scope } from 'wdc-cube';
import { t } from '../../../../../i18n/i18n';
import { gridQueryOf, type GridQuery } from '../../products/catalog-format';
import type { SupplierGridRow } from '../supplier-format';

/** Suppliers per page. */
export const SUPPLIER_PAGE_SIZE = 25;

/** Supplier list screen. */
@Observable
export class SupplierListScope extends Scope {
  @observe() loading = false;
  @observe() error?: string;
  @observe() rows: SupplierGridRow[] = [];
  @observe() total = 0;
  @observe() query: GridQuery = gridQueryOf(1, SUPPLIER_PAGE_SIZE, []);
  @observe() searchText = '';
  @observe() search?: string;

  onSyncSearch = Scope.SYNC_ACTION_STRING;
  onSearch = Scope.ASYNC_ACTION;
  onClearSearch = Scope.ASYNC_ACTION;
  onQuery = Scope.ASYNC_ACTION_ONE<GridQuery>();
  onOpen = Scope.ASYNC_ACTION_NUMBER;
  onNew = Scope.ASYNC_ACTION;

  get totalLabel(): string {
    return t('suppliers.total', { count: this.total });
  }
}
