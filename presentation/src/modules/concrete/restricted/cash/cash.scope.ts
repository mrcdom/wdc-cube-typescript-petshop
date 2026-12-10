/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Scope de `/loja/caixa` (Caixa): o caixa do dia escolhido, os passos do dia e o histórico.
 */
import { Observable, observe, Scope } from 'wdc-cube';
import { formatMoney } from '../../../../domain/index';
import { dayLabelOf, differenceLabelOf, type CashStatus, type HistoryLine, type MethodLine, type MovementLine } from './cash-lines';

/** Os passos do dia do caixa (o painel de passos): título e o que se faz em cada um. */
export const CASH_DAY_STEPS: readonly { caption: string; description: string }[] = [
  { caption: 'Abrir o caixa', description: 'Conte o troco que fica na gaveta e informe o valor de abertura.' },
  {
    caption: 'Receber e movimentar',
    description: 'As vendas do PDV entram aqui. Retire o excesso de dinheiro (sangria) ou reforce o troco (suprimento).',
  },
  { caption: 'Fechar o caixa', description: 'No fim do dia, conte cédulas e moedas e confira com o esperado.' },
];

/** Tela do caixa (`/loja/caixa`). */
@Observable
export class CashScope extends Scope {
  @observe() title = 'Caixa';
  /** Data (do endereço); sem ela, hoje. */
  @observe() date?: string;
  /** Hoje (`AAAA-MM-DD`). */
  @observe() today = '';
  @observe() loading = false;
  @observe() error?: string;

  /** Situação do caixa do dia. */
  @observe() status: CashStatus = 'sem_caixa';
  /** Id do caixa do dia (0 sem caixa). */
  @observe() registerId = 0;
  /** Centavos. */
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

  /** Quem está pode abrir, movimentar e fechar o caixa (gerente e caixa). */
  @observe() canOperate = false;
  /** Valor de abertura digitado (espelho). */
  @observe() openingText = '200.00';
  @observe() openingBusy = false;
  /** Falha ao abrir o caixa. */
  @observe() openError = '';

  onSelectDate = Scope.ASYNC_ACTION_STRING;
  onToday = Scope.ASYNC_ACTION;
  onSyncOpening = Scope.SYNC_ACTION_STRING;
  onOpenRegister = Scope.ASYNC_ACTION;
  onMovement = Scope.ASYNC_ACTION;
  onCloseRegister = Scope.ASYNC_ACTION;
  onRetry = Scope.ASYNC_ACTION;

  /** O dia mostrado (`AAAA-MM-DD`). */
  get day(): string {
    return this.date ?? this.today;
  }

  /** O dia mostrado é hoje. */
  get isToday(): boolean {
    return this.day === this.today;
  }

  /** O dia, para leitura. */
  get dayLabel(): string {
    return this.day ? `${dayLabelOf(this.day)}${this.isToday ? ' (hoje)' : ''}` : '';
  }

  /** O passo do dia: 0 sem caixa, 1 aberto, 2 fechado. */
  get stepIndex(): number {
    return this.status === 'sem_caixa' ? 0 : this.status === 'aberto' ? 1 : 2;
  }

  /** O que se faz no passo atual. */
  get stepDescription(): string {
    return CASH_DAY_STEPS[this.stepIndex]?.description ?? '';
  }

  /** Situação, para leitura. */
  get statusLabel(): string {
    if (this.status === 'aberto') return 'Caixa aberto';
    if (this.status === 'fechado') return 'Caixa fechado';
    return this.isToday ? 'Caixa ainda não aberto hoje' : 'Sem caixa neste dia';
  }

  /** Pode movimentar (sangria/suprimento) e fechar: caixa aberto de hoje. */
  get canMove(): boolean {
    return this.canOperate && this.isToday && this.status === 'aberto';
  }

  /** Pode abrir: hoje, sem caixa. */
  get canOpen(): boolean {
    return this.canOperate && this.isToday && this.status === 'sem_caixa' && !this.loading && !this.error;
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

  /** Total recebido no dia (todas as formas), em centavos. */
  get received(): number {
    return this.methods.reduce((sum, line) => sum + line.amount, 0);
  }

  get receivedLabel(): string {
    return formatMoney(this.received);
  }
}
