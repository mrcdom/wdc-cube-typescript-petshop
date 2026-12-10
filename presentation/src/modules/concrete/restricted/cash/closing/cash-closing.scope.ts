/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Scope de `/loja/caixa/fechamento` (Fechamento do caixa): assistente contagem → conferência →
 * divergência → confirmação.
 */
import { Observable, observe, Scope } from 'wdc-cube';
import { formatMoney } from '../../../../../domain/index';
import { I18n, t } from '../../../../../i18n/i18n';
import { differenceLabelOf, type MethodLine } from '../cash-lines';

/** Cédulas e moedas da contagem, em centavos. */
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
  /** "R$ 200", "R$ 0,50": a escrita do idioma, sem centavos nas notas inteiras. */
  get label() {
    return denominationLabel(cents as number);
  },
}));

function denominationLabel(cents: number): string {
  const digits = cents % 100 ? 2 : 0;
  // o espaço do Intl entre o símbolo e o número é rígido (U+00A0): na etiqueta, o espaço comum de antes
  return I18n.INSTANCE.number(cents / 100, {
    style: 'currency',
    currency: 'BRL',
    currencyDisplay: 'narrowSymbol',
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).replace(/\u00a0/g, ' ');
}

/** Os passos do assistente, no idioma atual. */
export function closingSteps(): string[] {
  return [t('cash.closing.stepCount'), t('cash.closing.stepCheck'), t('cash.closing.stepDifference'), t('cash.closing.stepConfirm')];
}

/** Quantos passos o assistente tem. */
export const CLOSING_STEP_COUNT = 4;

/** Diálogo de fechamento (`/loja/caixa/fechamento`). */
@Observable
export class CashClosingScope extends Scope {
  @observe() title = t('cash.closing.title');
  /** Passo, de 1 a 4 (do endereço). */
  @observe() step = 1;
  @observe() loading = false;
  /** Falha da carga, ou caixa que não pode ser fechado. */
  @observe() error = '';

  /** Centavos. */
  @observe() opening = 0;
  @observe() cashSales = 0;
  @observe() supplies = 0;
  @observe() withdrawals = 0;
  @observe() expected = 0;
  @observe() methods: MethodLine[] = [];
  /** Quantidade de cada cédula/moeda, na ordem de {@link DENOMINATIONS}. */
  @observe() counts: number[] = DENOMINATIONS.map(() => 0);
  /** A divergência foi reconhecida (exigido para seguir quando há diferença). */
  @observe() acknowledged = false;
  /** Fechar mesmo com vendas em aberto no dia (pedido depois de o servidor avisar). */
  @observe() force = false;
  /** Aviso do servidor sobre vendas em aberto. */
  @observe() draftsWarning = '';
  /** Aviso do passo (o que falta para seguir). */
  @observe() stepError = '';
  @observe() saving = false;

  onGoStep = Scope.ASYNC_ACTION_NUMBER;
  onSyncCount = Scope.SYNC_ACTION_TWO<number, string>();
  onAcknowledge = Scope.ASYNC_ACTION_BOOLEAN;
  onForce = Scope.ASYNC_ACTION_BOOLEAN;
  onClear = Scope.ASYNC_ACTION;
  onConfirm = Scope.ASYNC_ACTION;
  /** Fecha o diálogo (volta ao caixa). */
  onClose = Scope.ASYNC_ACTION;

  /** Os passos do assistente, como rótulos. */
  get stepCaptions(): string[] {
    return closingSteps();
  }

  /** Rótulos das cédulas e moedas. */
  get denominationLabels(): string[] {
    return DENOMINATIONS.map((d) => d.label);
  }

  /** Total contado, em centavos. */
  get counted(): number {
    return DENOMINATIONS.reduce((sum, d, index) => sum + d.cents * (this.counts[index] ?? 0), 0);
  }

  /** Subtotal de cada cédula/moeda, para leitura. */
  get subtotalLabels(): string[] {
    return DENOMINATIONS.map((d, index) => formatMoney(d.cents * (this.counts[index] ?? 0)));
  }

  /** Contado − esperado, em centavos. */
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

  /** Falta ou sobra, para leitura. */
  get differenceText(): string {
    if (this.difference === 0) return t('cash.closing.matches');
    return this.difference < 0
      ? t('cash.closing.missing', { amount: formatMoney(-this.difference) })
      : t('cash.closing.surplus', { amount: formatMoney(this.difference) });
  }

  /** Linhas da conferência (rótulo e valor). */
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

  /** Pode concluir: carregado, sem falha, divergência reconhecida se houver. */
  get canConfirm(): boolean {
    return !this.loading && !this.error && !this.saving && (this.difference === 0 || this.acknowledged);
  }
}
