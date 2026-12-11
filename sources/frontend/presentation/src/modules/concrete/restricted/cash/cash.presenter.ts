/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Presenter de `/store/cash` (Caixa): o caixa do dia (abrir, movimentar, fechar) e o histórico dos
 * últimos 30 dias. Os diálogos de sangria e de fechamento leem o caixa daqui e avisam (`refresh`).
 */
import { CubePresenter, Scope, untracked, type FlipIntent } from 'wdc-cube';
import { CashRegisterCreate, CashRegisterQuery, type CashSummary } from 'petshop-shared-api';
import { readIsoDate } from '../../../../domain/index';
import { apiSession } from '../../../../infra/index';
import { t } from '../../../../i18n/i18n';
import type { RootPresenter } from '../../../root.presenter';
import type { RestrictedPresenter } from '../restricted.presenter';
import { parseMoneyText } from '../sales/money-text';
import { apiFailureMessage } from '../sales/sale-tasks';
import { CashKeys } from './cash.key';
import { cashStatusOf, historyLineOf, methodLinesOf, movementLinesOf, movementTotal, todayIso } from './cash-lines';
import { CashScope } from './cash.scope';
import { CashClosingKeys } from './closing/cash-closing.key';
import { CashWithdrawalKeys } from './withdrawal/cash-withdrawal.key';

/** Os caixas da unidade: os dos últimos 30 dias, ou só o da data. */
export async function registersOf(unitId: number, date?: string): Promise<CashSummary[]> {
  return (await new CashRegisterQuery().unit(unitId).date(date).run(apiSession())).registers;
}
/** Perfis que operam o caixa (a API recusa os outros). */
const OPERATORS = ['manager', 'cashier'];

/** Tela do caixa. */
export class CashPresenter extends CubePresenter<RootPresenter, CashScope> {
  private shell?: RestrictedPresenter;
  private pending = 0;
  /** Unidade e dia do caixa em mãos (no diário: um flip que falha o devolve). */
  private readonly loadedFor = Scope.property(this.scope, '');
  /** O caixa do dia mostrado, como veio da API. */
  private shown: CashSummary | undefined;
  /** Cancels the subscription to the day turnover. */
  private stopWatchingDay = () => {};

  constructor(app: RootPresenter) {
    // outside the journal: see NEW_SCOPE_NOTE in modules/links.ts
    super(
      app,
      untracked(() => new CashScope()),
    );
  }

  override async applyParameters(intent: FlipIntent, initialization: boolean, _last: boolean): Promise<boolean> {
    const keys = new CashKeys(this.app, intent);
    // on every call: the level above decides the shell (and the slot, used straight from the keys) (rule 1)
    this.shell = keys.owner;
    if (!(await keys.owner?.allowEntry('cash', intent))) return false;
    if (initialization) {
      this.scope.onSelectDate = this.action(this.onSelectDate);
      this.scope.onToday = this.action(this.onToday);
      this.scope.onSyncOpening = (text) => untracked(() => (this.scope.openingText = text));
      this.scope.onOpenRegister = this.action(this.onOpenRegister);
      this.scope.onMovement = this.action(this.onMovement);
      this.scope.onCloseRegister = this.action(this.onCloseRegister);
      this.scope.onRetry = this.action(this.onRetry);
      this.scope.canOperate = OPERATORS.includes(this.app.session?.user.profile ?? '');
      // the signature does not come back on a failed flip: it waits for the commit (rule 18)
      this.afterCommit(() => (this.stopWatchingDay = this.app.watchDay(this.action(this.onNewDay))));
    }
    keys.cashScreen = this;
    keys.parentSlot(this.scope);

    this.scope.today = todayIso();
    this.scope.date = keys.date;
    // o mesmo dia (voltando de um diálogo): nada a buscar (regra 17)
    if (this.loadedFor() !== this.signature()) this.afterCommit(() => this.startLoad());
    else if (this.scope.loading) this.afterCommit(() => this.dropLoad()); // Voltar no meio de outra carga
    return true;
  }

  override publishParameters(intent: FlipIntent): void {
    const keys = new CashKeys(this.app, intent);
    keys.date = this.scope.date;
  }

  override release(): void {
    this.stopWatchingDay();
    super.release();
  }

  /** O caixa de hoje, se é o mostrado e está aberto (os diálogos operam nele). */
  get openRegister(): CashSummary | undefined {
    return this.scope.isToday && this.shown?.closing === null ? this.shown : undefined;
  }

  /** Quem mudou o caixa (sangria, fechamento) avisa: busca de novo. */
  async refresh(): Promise<void> {
    await this.reload();
  }

  // :: Actions

  protected async onSelectDate(iso: string): Promise<void> {
    const date = readIsoDate(iso);
    if (!date || date > this.scope.today) return;
    const next = date === this.scope.today ? undefined : date;
    if (next === this.scope.date) return;
    this.scope.date = next;
    await this.reload();
    this.updateHistory(); // same place: state + updateHistory (rule 7)
  }

  /**
   * O dia virou com o caixa aberto na tela: "hoje" passa ao dia novo, e a tela sem data no endereço mostra
   * o caixa dele. Com um diálogo por cima (sangria, fechamento), nada muda agora: a volta relê o relógio.
   */
  protected async onNewDay(today: string): Promise<void> {
    if (this.app.lastPlace !== CashKeys.place || today === this.scope.today) return;
    this.scope.today = today;
    if (this.scope.date === today) {
      this.scope.date = undefined; // a data escolhida virou hoje: sai do endereço
      this.updateHistory();
    }
    if (this.loadedFor() !== this.signature()) await this.reload();
  }

  protected async onToday(): Promise<void> {
    await this.onSelectDate(this.scope.today);
  }

  protected async onOpenRegister(): Promise<void> {
    if (!this.scope.canOpen) return;
    const opening = parseMoneyText(this.scope.openingText);
    if (opening === undefined) {
      this.scope.openError = t('cash.openingRequired');
      return;
    }
    this.scope.openError = '';
    this.scope.openingBusy = true;
    try {
      await new CashRegisterCreate().unit(this.unitId()).opening(opening).run(apiSession());
    } catch (caught) {
      const message = apiFailureMessage(caught);
      if (message === undefined) throw caught;
      this.scope.openError = message;
      return;
    } finally {
      this.scope.openingBusy = false;
    }
    await this.reload();
  }

  protected async onMovement(): Promise<void> {
    await new CashWithdrawalKeys(this.app).flip();
  }

  protected async onCloseRegister(): Promise<void> {
    await new CashClosingKeys(this.app).flip();
  }

  protected async onRetry(): Promise<void> {
    await this.reload();
  }

  // :: Loading

  private unitId(): number {
    return this.shell?.unitId ?? 0;
  }

  private signature(): string {
    return `${this.unitId()}:${this.scope.day}`;
  }

  /** O caixa do dia e o histórico (o dia pode ser mais antigo que o histórico). */
  private async fetch(): Promise<{ day: CashSummary | undefined; history: CashSummary[] }> {
    const unitId = this.unitId();
    const day = this.scope.day;
    const [history, ofDay] = await Promise.all([registersOf(unitId), registersOf(unitId, day)]);
    return { day: ofDay[0], history };
  }

  private startLoad(): void {
    const token = ++this.pending;
    const signature = this.signature();
    this.scope.loading = true;
    this.scope.error = undefined;
    void this.deliver(
      this.fetch(),
      (result) => this.show(result, token, signature),
      (caught) => this.fail(caught, token),
    );
  }

  private async reload(): Promise<void> {
    const token = ++this.pending;
    const signature = this.signature();
    this.scope.loading = true;
    this.scope.error = undefined;
    try {
      this.show(await this.fetch(), token, signature);
    } catch (caught) {
      this.fail(caught, token);
    }
  }

  private show(result: { day: CashSummary | undefined; history: CashSummary[] }, token: number, signature: string): void {
    if (token !== this.pending) return; // perdeu a corrida (regra 6)
    const scope = this.scope;
    const register = result.day;
    this.shown = register;
    scope.loading = false;
    scope.status = cashStatusOf(register);
    scope.registerId = register?.id ?? 0;
    scope.opening = register?.opening ?? 0;
    scope.cashSales = register?.cashSales ?? 0;
    scope.supplies = register ? movementTotal(register.movements, 'top_up') : 0;
    scope.withdrawals = register ? movementTotal(register.movements, 'withdrawal') : 0;
    scope.expected = register?.expected ?? 0;
    scope.closing = register?.closing ?? null;
    scope.difference = register?.difference ?? null;
    scope.saleCount = register?.saleCount ?? 0;
    scope.methods = register ? methodLinesOf(register) : [];
    scope.movements = register ? movementLinesOf(register.movements) : [];
    scope.history = result.history.map(historyLineOf);
    this.loadedFor(signature);
  }

  /** Descarta a carga em voo (ela era de outro endereço). */
  private dropLoad(): void {
    ++this.pending;
    this.scope.loading = false;
  }

  private fail(caught: unknown, token: number): void {
    if (token !== this.pending) return;
    this.scope.loading = false;
    const message = apiFailureMessage(caught);
    if (message === undefined) throw caught;
    this.loadedFor('');
    this.scope.error = message;
  }
}
