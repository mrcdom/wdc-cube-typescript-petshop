/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Scope of `/store/cash/closing` (Cash register closing): wizard count → check →
 * discrepancy → confirmation.
 */
import { Observable, observe, Scope } from 'wdc-cube';
import { formatMoney } from '../../../../../domain/index';
import { I18n, t } from '../../../../../i18n/i18n';
import { differenceLabelOf, type MethodLine } from '../cash-lines';

/** Bills and coins of the count, in cents. */
export const DENOMINATIONS: readonly { cents: number; label: string; coin: boolean }[] = [
  [20000, false],
  [10000, false],
  [5000, false],
  [2000, false],
  [1000, false],
  [500, false],
  [200, false],
  [100, true],
  [50, true],
  [25, true],
  [10, true],
  [5, true],
].map(([cents, coin]) => ({
  cents: cents as number,
  coin: coin as boolean,
  /** "R$ 200", "R$ 0,50": the language's writing, without cents on whole bills. */
  get label() {
    return denominationLabel(cents as number);
  },
}));

function denominationLabel(cents: number): string {
  const digits = cents % 100 ? 2 : 0;
  // Intl's space between the symbol and the number is non-breaking (U+00A0): on the label, the regular space as before
  return I18n.INSTANCE.number(cents / 100, {
    style: 'currency',
    currency: 'BRL',
    currencyDisplay: 'narrowSymbol',
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).replace(/\u00a0/g, ' ');
}

/** The wizard's steps, in the current language. */
export function closingSteps(): string[] {
  return [t('cash.closing.stepCount'), t('cash.closing.stepCheck'), t('cash.closing.stepDifference'), t('cash.closing.stepConfirm')];
}

/** Quantos passos o assistente tem. */
export const CLOSING_STEP_COUNT = 4;

/** Closing dialog (`/store/cash/closing`). */
@Observable
export class CashClosingScope extends Scope {
  @observe() title = t('cash.closing.title');
  /** Step, from 1 to 4 (from the address). */
  @observe() step = 1;
  @observe() loading = false;
  /** Load failure, or a register that cannot be closed. */
  @observe() error = '';

  /** Cents. */
  @observe() opening = 0;
  @observe() cashSales = 0;
  @observe() supplies = 0;
  @observe() withdrawals = 0;
  @observe() expected = 0;
  @observe() methods: MethodLine[] = [];
  /** Quantity of each bill/coin, in the order of {@link DENOMINATIONS}. */
  @observe() counts: number[] = DENOMINATIONS.map(() => 0);
  /** The discrepancy was acknowledged (required to move on when there is a difference). */
  @observe() acknowledged = false;
  /** Close even with open sales in the day (requested after the server warns). */
  @observe() force = false;
  /** The server's notice about open sales. */
  @observe() draftsWarning = '';
  /** Notice of the step (what is missing to move on). */
  @observe() stepError = '';
  @observe() saving = false;

  onGoStep = Scope.ASYNC_ACTION_NUMBER;
  onSyncCount = Scope.SYNC_ACTION_TWO<number, string>();
  onAcknowledge = Scope.ASYNC_ACTION_BOOLEAN;
  onForce = Scope.ASYNC_ACTION_BOOLEAN;
  onClear = Scope.ASYNC_ACTION;
  onConfirm = Scope.ASYNC_ACTION;
  /** Closes the dialog (back to the register). */
  onClose = Scope.ASYNC_ACTION;

  /** The wizard's steps, as labels. */
  get stepCaptions(): string[] {
    return closingSteps();
  }

  /** Labels of the bills and coins. */
  get denominationLabels(): string[] {
    return DENOMINATIONS.map((d) => d.label);
  }

  /** Total counted, in cents. */
  get counted(): number {
    return DENOMINATIONS.reduce((sum, d, index) => sum + d.cents * (this.counts[index] ?? 0), 0);
  }

  /** Subtotal of each bill/coin, for display. */
  get subtotalLabels(): string[] {
    return DENOMINATIONS.map((d, index) => formatMoney(d.cents * (this.counts[index] ?? 0)));
  }

  /** Counted − expected, in cents. */
  get difference(): number {
    return this.counted - this.expected;
  }

  get countedLabel(): string {
    return formatMoney(this.counted);
  }

  get expectedLabel(): string {
    return formatMoney(this.expected);
  }

  get differenceLabel(): string {
    return differenceLabelOf(this.difference);
  }

  /** Shortage or surplus, for display. */
  get differenceText(): string {
    if (this.difference === 0) return t('cash.closing.matches');
    return this.difference < 0
      ? t('cash.closing.missing', { amount: formatMoney(-this.difference) })
      : t('cash.closing.surplus', { amount: formatMoney(this.difference) });
  }

  /** Rows of the check (label and value). */
  get checkLines(): [string, string][] {
    return [
      [t('cash.openingChange'), formatMoney(this.opening)],
      [t('cash.cashSales'), formatMoney(this.cashSales)],
      [t('cash.supplies'), formatMoney(this.supplies)],
      [t('cash.withdrawals'), this.withdrawals ? `− ${formatMoney(this.withdrawals)}` : formatMoney(0)],
      [t('cash.closing.expectedDrawer'), formatMoney(this.expected)],
      [t('cash.closing.counted'), formatMoney(this.counted)],
    ];
  }

  /** Can finish: loaded, no failure, discrepancy acknowledged if there is one. */
  get canConfirm(): boolean {
    return !this.loading && !this.error && !this.saving && (this.difference === 0 || this.acknowledged);
  }
}
