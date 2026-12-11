/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Linhas de leitura do caixa (formas, movimentos, histórico) e o dia de hoje.
 */
import { formatDate, formatDateTime, formatMoney, PAYMENT_METHODS, type PaymentMethod } from '../../../../domain/index';
import { I18n, t } from '../../../../i18n/i18n';
import { Clock } from '../../../../infra/index';
import { PAYMENT_METHOD_LABELS } from '../sales/sales.vocab';
import type { CashMovement, CashSummary } from 'petshop-shared-api';

/** Hoje (`AAAA-MM-DD`), pelo relógio da aplicação (o mesmo dia local da API, que roda no navegador). */
export function todayIso(): string {
  return Clock.INSTANCE.today();
}

/** Diferença com sinal ("+ R$ 5,00", "− R$ 12,30", "sem diferença"). */
export function differenceLabelOf(cents: number | null): string {
  if (cents === null) return '';
  if (cents === 0) return t('cash.noDifference');
  return `${cents > 0 ? '+' : '−'} ${formatMoney(Math.abs(cents))}`;
}

/** Situação de um caixa. */
export type CashStatus = 'sem_caixa' | 'aberto' | 'fechado';

/** Situação do caixa (ou da falta dele). */
export function cashStatusOf(register: CashSummary | undefined): CashStatus {
  if (!register) return 'sem_caixa';
  return register.closing === null ? 'aberto' : 'fechado';
}

/** Recebido numa forma. */
export interface MethodLine {
  readonly method: PaymentMethod;
  readonly label: string;
  /** Centavos. */
  readonly amount: number;
  readonly amountLabel: string;
}

/** O recebido por forma, na ordem das formas. */
export function methodLinesOf(register: CashSummary): MethodLine[] {
  return PAYMENT_METHODS.map((method) => ({
    method,
    label: PAYMENT_METHOD_LABELS[method],
    amount: register.byMethod[method] ?? 0,
    amountLabel: formatMoney(register.byMethod[method] ?? 0),
  }));
}

/** Movimento, para a grade. */
export interface MovementLine {
  readonly key: string;
  readonly at: string;
  readonly atLabel: string;
  readonly kindLabel: string;
  /** Centavos, com sinal (sangria negativa). */
  readonly amount: number;
  readonly amountLabel: string;
  readonly note: string;
}

/** Os movimentos, do mais novo ao mais antigo. */
export function movementLinesOf(movements: readonly CashMovement[]): MovementLine[] {
  return movements
    .map((movement, index) => {
      const amount = movement.kind === 'withdrawal' ? -movement.amount : movement.amount;
      return {
        key: String(index),
        at: movement.at,
        atLabel: formatDateTime(movement.at).slice(11) || formatDateTime(movement.at),
        kindLabel: movement.kind === 'withdrawal' ? t('cash.movement.withdrawal') : t('cash.movement.top_up'),
        amount,
        amountLabel: `${amount < 0 ? '−' : '+'} ${formatMoney(Math.abs(amount))}`,
        note: movement.note,
      };
    })
    .reverse();
}

/** Soma dos movimentos de um tipo, em centavos. */
export function movementTotal(movements: readonly CashMovement[], kind: CashMovement['kind']): number {
  return movements.filter((movement) => movement.kind === kind).reduce((sum, movement) => sum + movement.amount, 0);
}

/** Linha do histórico (um caixa por dia). */
export interface HistoryLine {
  /** Data ISO (id da linha). */
  readonly date: string;
  readonly dateLabel: string;
  readonly statusLabel: string;
  readonly saleCount: number;
  readonly openingLabel: string;
  readonly expectedLabel: string;
  readonly closingLabel: string;
  /** Centavos, ou `null` se aberto. */
  readonly difference: number | null;
  readonly differenceLabel: string;
}

/** O dia, para leitura ("sex, 04/12/2026"; "Fri, 12/04/2026"): o dia da semana abreviado do idioma, sem o ponto. */
export function dayLabelOf(iso: string): string {
  const weekday = I18n.INSTANCE.date(iso, { weekday: 'short' }).replace(/\.$/, '');
  return `${weekday}, ${formatDate(iso)}`;
}

/** A linha do histórico de um caixa. */
export function historyLineOf(register: CashSummary): HistoryLine {
  const status = cashStatusOf(register);
  return {
    date: register.date,
    dateLabel: dayLabelOf(register.date),
    statusLabel: status === 'aberto' ? t('cash.open') : t('cash.closed'),
    saleCount: register.saleCount,
    openingLabel: formatMoney(register.opening),
    expectedLabel: formatMoney(register.expected),
    closingLabel: register.closing === null ? '—' : formatMoney(register.closing),
    difference: register.difference,
    differenceLabel: register.difference === null ? '—' : differenceLabelOf(register.difference),
  };
}
