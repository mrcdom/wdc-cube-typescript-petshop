/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Scope de `/loja/caixa/sangria` (Sangria ou suprimento): tipo, valor e observação.
 */
import { Observable, observe, Scope } from 'wdc-cube';
import { formatMoney } from '../../../../../domain/index';
import { t } from '../../../../../i18n/i18n';
import { parseMoneyText } from '../../sales/money-text';

/** Tipos de movimento, na ordem das opções. */
export const MOVEMENT_KINDS = ['sangria', 'suprimento'] as const;

/** Tamanho máximo da observação (o da API). */
export const MOVEMENT_NOTE_MAX = 200;

/** Diálogo de sangria ou suprimento (`/loja/caixa/sangria`). */
@Observable
export class CashWithdrawalScope extends Scope {
  @observe() title = t('cash.withdrawal.title');
  /** 0 sangria, 1 suprimento. */
  @observe() kindIndex = 0;
  /** Valor digitado (espelho). */
  @observe() amountText = '';
  /** Observação digitada (espelho). */
  @observe() note = '';
  /** Dinheiro na gaveta agora (o teto da sangria), em centavos; `undefined` sem caixa aberto. */
  @observe() drawer?: number;
  @observe() saving = false;
  @observe() error = '';

  onSelectKind = Scope.ASYNC_ACTION_NUMBER;
  onSyncAmount = Scope.SYNC_ACTION_STRING;
  onSyncNote = Scope.SYNC_ACTION_STRING;
  onSave = Scope.ASYNC_ACTION;
  /** Fecha o diálogo (volta ao caixa). */
  onClose = Scope.ASYNC_ACTION;

  /** Opções do tipo. */
  get kindOptions(): string[] {
    return [t('cash.withdrawal.kindWithdrawal'), t('cash.withdrawal.kindSupply')];
  }

  /** Contador da observação ("12/200"). */
  get noteCountLabel(): string {
    return `${this.note.length}/${MOVEMENT_NOTE_MAX}`;
  }

  /** O valor, em centavos. */
  get amount(): number | undefined {
    return parseMoneyText(this.amountText);
  }

  /** Dinheiro na gaveta, para leitura. */
  get drawerLabel(): string {
    return this.drawer === undefined ? t('cash.withdrawal.noRegister') : t('cash.withdrawal.drawer', { amount: formatMoney(this.drawer) });
  }

  /** O que a gaveta terá depois do movimento, para leitura. */
  get afterLabel(): string {
    const amount = this.amount;
    if (this.drawer === undefined || !amount) return '';
    const after = this.drawer + (this.kindIndex === 0 ? -amount : amount);
    return after < 0 ? '' : t('cash.withdrawal.after', { amount: formatMoney(after) });
  }

  /** Pode salvar. */
  get canSave(): boolean {
    const amount = this.amount;
    if (this.saving || this.drawer === undefined || !amount) return false;
    return this.kindIndex !== 0 || amount <= this.drawer;
  }

  /** Aviso de valor acima da gaveta (sangria). */
  get amountError(): string {
    const amount = this.amount;
    return this.kindIndex === 0 && amount && this.drawer !== undefined && amount > this.drawer
      ? t('cash.withdrawal.tooBig')
      : '';
  }
}
