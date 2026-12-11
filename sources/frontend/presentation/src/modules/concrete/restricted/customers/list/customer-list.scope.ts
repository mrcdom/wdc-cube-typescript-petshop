/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Scope de `/store/customers/list`: os filtros (do conceito), a página da grade e as linhas.
 */
import { I18n, t } from '../../../../../i18n/i18n';
import { Observable, observe, Scope } from 'wdc-cube';
import type { SortTerm } from '../../../../../domain/index';
import { CUSTOMER_PAGE_SIZE, CUSTOMER_STATUS_CODES, CUSTOMER_STATUS_LABELS, type CustomerStatus } from '../customers-table';
import type { CustomerSituation } from 'petshop-shared-api';

/** Pedido de consulta vindo da grade: ordem (códigos das colunas) e página (a partir de 1). */
export interface CustomerGridQuery {
  sort: SortTerm[];
  page: number;
}

/** Uma linha da lista (um tutor), reaproveitada por identidade entre as cargas. */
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
  /** Centavos (cru, para ordenar ou somar). */
  @observe() balance = 0;
  @observe() balanceLabel = '';
  @observe() sinceLabel = '';

  /** Abre a ficha do tutor. */
  onOpen = Scope.ASYNC_ACTION;
}

/** Tela de tutores (`/store/customers/list`). */
@Observable
export class CustomerListScope extends Scope {
  /** O que a busca mostra enquanto se digita (espelho da digitação). */
  @observe() searchText = '';
  /** A busca aplicada (do conceito, no endereço). */
  @observe() search?: string;
  @observe() status?: CustomerStatus;
  @observe() page = 1;
  /** Ordem: códigos das colunas (`name`, `since`...). */
  @observe() sort: SortTerm[] = [];
  @observe() rows: CustomerRowScope[] = [];
  /** Total de tutores que atendem aos filtros. */
  @observe() total = 0;
  @observe() loading = false;
  /** Falha da última carga, para a tela (com "tentar de novo"). */
  @observe() error?: string;
  /** O perfil pode cadastrar tutores. */
  @observe() canCreate = false;

  /** Linhas por página. */
  readonly pageSize = CUSTOMER_PAGE_SIZE;

  /** Espelho da digitação da busca (sem guarda); a busca sai sozinha quando a digitação para. */
  onSyncSearch = Scope.SYNC_ACTION_STRING;
  /** Aplica a busca já (Enter). */
  onSearch = Scope.ASYNC_ACTION;
  /** Troca o filtro de situação (`undefined` = todos). */
  onStatus = Scope.ASYNC_ACTION_ONE<CustomerStatus | undefined>();
  /** A grade pediu outra ordem ou página. */
  onQuery = Scope.ASYNC_ACTION_ONE<CustomerGridQuery>();
  /** Limpa busca e situação. */
  onClearFilters = Scope.ASYNC_ACTION;
  /** Tenta carregar de novo, depois de uma falha. */
  onRetry = Scope.ASYNC_ACTION;
  /** Abre o cadastro de um tutor novo. */
  onNew = Scope.ASYNC_ACTION;

  /** As escolhas do filtro de situação, com "Todos" na frente. */
  get statusOptions(): { code: CustomerStatus | undefined; label: string }[] {
    return [
      { code: undefined, label: t('customers.list.allStatuses') },
      ...CUSTOMER_STATUS_CODES.map((code) => ({ code, label: CUSTOMER_STATUS_LABELS[code] })),
    ];
  }

  /** Posição do filtro de situação nas escolhas. */
  get statusIndex(): number {
    return this.status ? CUSTOMER_STATUS_CODES.indexOf(this.status) + 1 : 0;
  }

  /** Há filtro aplicado. */
  get filtered(): boolean {
    return !!this.search || !!this.status;
  }

  /** Resumo da contagem ("2.398 tutores"). */
  get countLabel(): string {
    if (this.loading && this.rows.length === 0) return t('customers.loading');
    return t('customers.list.count', { count: this.total, total: I18n.INSTANCE.number(this.total) });
  }
}
