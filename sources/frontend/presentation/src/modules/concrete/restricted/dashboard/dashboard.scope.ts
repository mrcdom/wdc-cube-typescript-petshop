/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Scope de `/store/dashboard` (Painel): o seletor de período, a pilha de cartões e o que dá para acrescentar.
 */
import { Observable, observe, Scope } from 'wdc-cube';
import { formatDate } from '../../../../domain/index';
import { t } from '../../../../i18n/i18n';
import type { PeriodPickerScope } from '../../../../components/period-picker/period-picker.scope';
import type { DashCardScope } from './card.scope';

/** Um cartão fora da pilha (o menu "Adicionar cartão"). */
export interface CardOption {
  /** Id do cartão. */
  id: string;
  /** Nome. */
  label: string;
}

/** Tela painel (`/store/dashboard`). */
@Observable
export class DashboardScope extends Scope {
  @observe() title = t('dashboard.title');
  /** Data dos indicadores (ISO), quando chegam. */
  @observe() date = '';
  /** O seletor de período (componente; entregue uma vez). */
  @observe() periodPicker?: PeriodPickerScope;
  /** Os cartões, na ordem do endereço. */
  @observe() cards: DashCardScope[] = [];
  /** Os cartões fora da pilha. */
  @observe() hidden: CardOption[] = [];
  /** A pilha é a padrão? (o botão "Restaurar" some). */
  @observe() isDefault = true;
  /** Esperando o servidor. */
  @observe() loading = false;
  /** Falha da última carga (o painel mostra e oferece tentar de novo). */
  @observe() error = '';

  /** Acrescenta o cartão (pelo id) ao fim da pilha. */
  onAddCard = Scope.ASYNC_ACTION_STRING;
  /** Volta à pilha padrão. */
  onResetCards = Scope.ASYNC_ACTION;
  /** Carrega de novo. */
  onRetry = Scope.ASYNC_ACTION;

  /** Subtítulo: o dia dos indicadores. */
  get subtitle(): string {
    return this.date ? t('dashboard.subtitle', { date: formatDate(this.date) }) : t('dashboard.loading');
  }
}
