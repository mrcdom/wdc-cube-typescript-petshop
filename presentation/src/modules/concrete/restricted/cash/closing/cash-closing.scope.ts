/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Scope de `/loja/caixa/fechamento` (Fechamento do caixa): assistente contagem → conferência →
 * divergência → confirmação.
 */
import { Observable, observe, Scope } from 'wdc-cube';
import { formatMoney } from '../../../../../domain/index';
import { differenceLabelOf, type MethodLine } from '../cash-lines';

/** Cédulas e moedas da contagem, em centavos. */
export const DENOMINATIONS: readonly { cents: number; label: string; coin: boolean }[] = [
  { cents: 20000, label: 'R$ 200', coin: false },
  { cents: 10000, label: 'R$ 100', coin: false },
  { cents: 5000, label: 'R$ 50', coin: false },
  { cents: 2000, label: 'R$ 20', coin: false },
  { cents: 1000, label: 'R$ 10', coin: false },
  { cents: 500, label: 'R$ 5', coin: false },
  { cents: 200, label: 'R$ 2', coin: false },
  { cents: 100, label: 'R$ 1', coin: true },
  { cents: 50, label: 'R$ 0,50', coin: true },
  { cents: 25, label: 'R$ 0,25', coin: true },
  { cents: 10, label: 'R$ 0,10', coin: true },
  { cents: 5, label: 'R$ 0,05', coin: true },
];

/** Os passos do assistente. */
export const CLOSING_STEPS = ['Contagem', 'Conferência', 'Divergência', 'Confirmação'] as const;

/** Diálogo de fechamento (`/loja/caixa/fechamento`). */
@Observable
export class CashClosingScope extends Scope {
  @observe() title = 'Fechamento do caixa';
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
    if (this.difference === 0) return 'O dinheiro contado confere com o esperado.';
    return this.difference < 0
      ? `Falta ${formatMoney(-this.difference)} na gaveta.`
      : `Sobra ${formatMoney(this.difference)} na gaveta.`;
  }

  /** Linhas da conferência (rótulo e valor). */
  get checkLines(): [string, string][] {
    return [
      ['Abertura (troco)', formatMoney(this.opening)],
      ['Vendas em dinheiro', formatMoney(this.cashSales)],
      ['Suprimentos', formatMoney(this.supplies)],
      ['Sangrias', this.withdrawals ? `− ${formatMoney(this.withdrawals)}` : formatMoney(0)],
      ['Esperado na gaveta', formatMoney(this.expected)],
      ['Contado', formatMoney(this.counted)],
    ];
  }

  /** Pode concluir: carregado, sem falha, divergência reconhecida se houver. */
  get canConfirm(): boolean {
    return !this.loading && !this.error && !this.saving && (this.difference === 0 || this.acknowledged);
  }
}
