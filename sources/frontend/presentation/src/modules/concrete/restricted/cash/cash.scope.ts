/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Scope of `/store/cash` (Cash register): the register of the chosen day, the day's steps and the history.
 */
import { Observable, observe, Scope } from 'wdc-cube';
import { formatMoney } from '../../../../domain/index';
import { t } from '../../../../i18n/i18n';
import { dayLabelOf, differenceLabelOf, type CashStatus, type HistoryLine, type MethodLine, type MovementLine } from './cash-lines';

/** A step of the cash register's day: title and what is done in it. */
export interface CashDayStep {
  readonly caption: string;
  readonly description: string;
}

/** The steps of the cash register's day (the steps panel), in the current language. */
export function cashDaySteps(): CashDayStep[] {
  return [
    { caption: t('cash.steps.openCaption'), description: t('cash.steps.openText') },
    { caption: t('cash.steps.receiveCaption'), description: t('cash.steps.receiveText') },
    { caption: t('cash.steps.closeCaption'), description: t('cash.steps.closeText') },
  ];
}

/** Cash register screen (`/store/cash`). */
@Observable
export class CashScope extends Scope {
  @observe() title = t('sections.cash');
  /** Date (from the address); without it, today. */
  @observe() date?: string;
  /** Today (`AAAA-MM-DD`). */
  @observe() today = '';
  @observe() loading = false;
  @observe() error?: string;

  /** Status of the day's register. */
  @observe() status: CashStatus = 'no_register';
  /** Id of the day's register (0 without a register). */
  @observe() registerId = 0;
  /** Cents. */
  @observe() opening = 0;
  @observe() cashSales = 0;
  @observe() supplies = 0;
  @observe() withdrawals = 0;
  @observe() expected = 0;
  @observe() closing: number | null = null;
  @observe() difference: number | null = null;
  @observe() saleCount = 0;
  @observe() methods: MethodLine[] = [];
  @observe() movements: MovementLine[] = [];
  @observe() history: HistoryLine[] = [];

  /** Whoever is here can open, move and close the register (manager and cashier). */
  @observe() canOperate = false;
  /** Typed opening amount (mirror). */
  @observe() openingText = '200.00';
  @observe() openingBusy = false;
  /** Failure opening the register. */
  @observe() openError = '';

  onSelectDate = Scope.ASYNC_ACTION_STRING;
  onToday = Scope.ASYNC_ACTION;
  onSyncOpening = Scope.SYNC_ACTION_STRING;
  onOpenRegister = Scope.ASYNC_ACTION;
  onMovement = Scope.ASYNC_ACTION;
  onCloseRegister = Scope.ASYNC_ACTION;
  onRetry = Scope.ASYNC_ACTION;

  /** The day shown (`AAAA-MM-DD`). */
  get day(): string {
    return this.date ?? this.today;
  }

  /** The day shown is today. */
  get isToday(): boolean {
    return this.day === this.today;
  }

  /** The day, for display. */
  get dayLabel(): string {
    if (!this.day) return '';
    const day = dayLabelOf(this.day);
    return this.isToday ? t('cash.today', { day }) : day;
  }

  /** The day's step: 0 without a register, 1 open, 2 closed. */
  get stepIndex(): number {
    return this.status === 'no_register' ? 0 : this.status === 'open' ? 1 : 2;
  }

  /** What is done in the current step. */
  get stepDescription(): string {
    return this.daySteps[this.stepIndex]?.description ?? '';
  }

  /** The day's steps, for the panel. */
  get daySteps(): CashDayStep[] {
    return cashDaySteps();
  }

  /** Status, for display. */
  get statusLabel(): string {
    if (this.status === 'open') return t('cash.status.open');
    if (this.status === 'closed') return t('cash.status.closed');
    return this.isToday ? t('cash.status.notOpenToday') : t('cash.status.noneThisDay');
  }

  /** Can move (withdrawal/top-up) and close: today's open register. */
  get canMove(): boolean {
    return this.canOperate && this.isToday && this.status === 'open';
  }

  /** Can open: today, without a register. */
  get canOpen(): boolean {
    return this.canOperate && this.isToday && this.status === 'no_register' && !this.loading && !this.error;
  }

  get openingLabel(): string {
    return formatMoney(this.opening);
  }

  get cashSalesLabel(): string {
    return formatMoney(this.cashSales);
  }

  get suppliesLabel(): string {
    return formatMoney(this.supplies);
  }

  get withdrawalsLabel(): string {
    return this.withdrawals ? `− ${formatMoney(this.withdrawals)}` : formatMoney(0);
  }

  get expectedLabel(): string {
    return formatMoney(this.expected);
  }

  get closingLabel(): string {
    return this.closing === null ? '—' : formatMoney(this.closing);
  }

  get differenceLabel(): string {
    return this.difference === null ? '—' : differenceLabelOf(this.difference);
  }

  /** Total received in the day (all methods), in cents. */
  get received(): number {
    return this.methods.reduce((sum, line) => sum + line.amount, 0);
  }

  get receivedLabel(): string {
    return formatMoney(this.received);
  }

  /** Sales of the day, for display ("3 vendas"). */
  get saleCountLabel(): string {
    return t('cash.sales', { count: this.saleCount });
  }
}
