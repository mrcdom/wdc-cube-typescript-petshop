/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Scope of `/store/cash/withdrawal` (Withdrawal or top-up): kind, amount and note.
 */
import { Observable, observe, Scope } from 'wdc-cube';
import { formatMoney } from '../../../../../domain/index';
import { t } from '../../../../../i18n/i18n';
import { parseMoneyText } from '../../sales/money-text';

/** Movement kinds, in the order of the options. */
export const MOVEMENT_KINDS = ['withdrawal', 'top_up'] as const;

/** Maximum length of the note (the API's). */
export const MOVEMENT_NOTE_MAX = 200;

/** Withdrawal or top-up dialog (`/store/cash/withdrawal`). */
@Observable
export class CashWithdrawalScope extends Scope {
  @observe() title = t('cash.withdrawal.title');
  /** 0 sangria, 1 suprimento. */
  @observe() kindIndex = 0;
  /** Typed amount (mirror). */
  @observe() amountText = '';
  /** Typed note (mirror). */
  @observe() note = '';
  /** Cash in the drawer now (the withdrawal ceiling), in cents; `undefined` with no open register. */
  @observe() drawer?: number;
  @observe() saving = false;
  @observe() error = '';

  onSelectKind = Scope.ASYNC_ACTION_NUMBER;
  onSyncAmount = Scope.SYNC_ACTION_STRING;
  onSyncNote = Scope.SYNC_ACTION_STRING;
  onSave = Scope.ASYNC_ACTION;
  /** Closes the dialog (back to the register). */
  onClose = Scope.ASYNC_ACTION;

  /** Kind options. */
  get kindOptions(): string[] {
    return [t('cash.withdrawal.kindWithdrawal'), t('cash.withdrawal.kindSupply')];
  }

  /** Note counter ("12/200"). */
  get noteCountLabel(): string {
    return `${this.note.length}/${MOVEMENT_NOTE_MAX}`;
  }

  /** The amount, in cents. */
  get amount(): number | undefined {
    return parseMoneyText(this.amountText);
  }

  /** Cash in the drawer, for display. */
  get drawerLabel(): string {
    return this.drawer === undefined ? t('cash.withdrawal.noRegister') : t('cash.withdrawal.drawer', { amount: formatMoney(this.drawer) });
  }

  /** What the drawer will have after the movement, for display. */
  get afterLabel(): string {
    const amount = this.amount;
    if (this.drawer === undefined || !amount) return '';
    const after = this.drawer + (this.kindIndex === 0 ? -amount : amount);
    return after < 0 ? '' : t('cash.withdrawal.after', { amount: formatMoney(after) });
  }

  /** Can save. */
  get canSave(): boolean {
    const amount = this.amount;
    if (this.saving || this.drawer === undefined || !amount) return false;
    return this.kindIndex !== 0 || amount <= this.drawer;
  }

  /** Notice of an amount above the drawer (withdrawal). */
  get amountError(): string {
    const amount = this.amount;
    return this.kindIndex === 0 && amount && this.drawer !== undefined && amount > this.drawer ? t('cash.withdrawal.tooBig') : '';
  }
}
