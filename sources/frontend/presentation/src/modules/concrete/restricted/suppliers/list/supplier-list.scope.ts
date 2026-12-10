/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Scope de `/loja/fornecedores/lista`: a busca e a grade de fornecedores do servidor (página do
 * endereço, modo controlado).
 */
import { Observable, observe, Scope } from 'wdc-cube';
import { t } from '../../../../../i18n/i18n';
import { gridQueryOf, type GridQuery } from '../../products/catalog-format';
import type { SupplierGridRow } from '../supplier-format';

/** Fornecedores por página. */
export const SUPPLIER_PAGE_SIZE = 25;

/** Tela da lista de fornecedores. */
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
