/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Scope da aba "Histórico" da ficha do tutor: atendimentos e compras, mais recentes primeiro.
 */
import { Observable, observe, Scope } from 'wdc-cube';

/** Um acontecimento do histórico (atendimento ou compra). */
@Observable
export class CustomerEventScope extends Scope {
  /** Data e hora ISO (para ordenar). */
  @observe() at = '';
  @observe() whenLabel = '';
  @observe() kind: 'atendimento' | 'compra' = 'atendimento';
  @observe() kindLabel = '';
  @observe() description = '';
  @observe() statusLabel = '';
  /** Centavos. */
  @observe() amount = 0;
  @observe() amountLabel = '';
}

/** Aba "Histórico". */
@Observable
export class CustomerHistoryTabScope extends Scope {
  @observe() events: CustomerEventScope[] = [];
  @observe() loading = false;
  @observe() error?: string;
  /** Soma das compras pagas, em centavos. */
  @observe() spent = 0;
  @observe() spentLabel = '';
  @observe() visitCount = 0;
  @observe() lastVisitLabel = '';

  onRetry = Scope.ASYNC_ACTION;
}
