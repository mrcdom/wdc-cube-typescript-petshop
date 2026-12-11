/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Scope of `/store/dashboard` (Dashboard): the period picker, the card stack and what can be added.
 */
import { Observable, observe, Scope } from 'wdc-cube';
import { formatDate } from '../../../../domain/index';
import { t } from '../../../../i18n/i18n';
import type { PeriodPickerScope } from '../../../../components/period-picker/period-picker.scope';
import type { DashCardScope } from './card.scope';

/** A card outside the stack (the "Add card" menu). */
export interface CardOption {
  /** Card id. */
  id: string;
  /** Name. */
  label: string;
}

/** Dashboard screen (`/store/dashboard`). */
@Observable
export class DashboardScope extends Scope {
  @observe() title = t('dashboard.title');
  /** Date of the indicators (ISO), when they arrive. */
  @observe() date = '';
  /** The period picker (component; handed over once). */
  @observe() periodPicker?: PeriodPickerScope;
  /** The cards, in the address's order. */
  @observe() cards: DashCardScope[] = [];
  /** The cards outside the stack. */
  @observe() hidden: CardOption[] = [];
  /** Is the stack the default one? (the "Restore" button goes away). */
  @observe() isDefault = true;
  /** Waiting for the server. */
  @observe() loading = false;
  /** Failure of the last load (the dashboard shows it and offers to try again). */
  @observe() error = '';

  /** Adds the card (by id) to the end of the stack. */
  onAddCard = Scope.ASYNC_ACTION_STRING;
  /** Back to the default stack. */
  onResetCards = Scope.ASYNC_ACTION;
  /** Loads again. */
  onRetry = Scope.ASYNC_ACTION;

  /** Subtitle: the day of the indicators. */
  get subtitle(): string {
    return this.date ? t('dashboard.subtitle', { date: formatDate(this.date) }) : t('dashboard.loading');
  }
}
