/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Presenter of `/store/cash` (Cash register): the day's register (open, move, close) and the history of the
 * last 30 days. The withdrawal and closing dialogs read the register from here and notify (`refresh`).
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

/** The unit's cash registers: those of the last 30 days, or only the one of the date. */
export async function registersOf(unitId: number, date?: string): Promise<CashSummary[]> {
  return (await new CashRegisterQuery({ unit: unitId, date }).run(apiSession())).registers;
}
/** Profiles that operate the cash register (the API refuses the others). */
const OPERATORS = ['manager', 'cashier'];

/** The key of the register's load: the last one asked for wins. */
const REGISTER_LOAD = 'register';

/** Cash register screen. */
export class CashPresenter extends CubePresenter<RootPresenter, CashScope> {
  private shell?: RestrictedPresenter;
  /** Unit and day of the register at hand (in the journal: a failed flip gives it back). */
  private readonly loadedFor = Scope.property(this.scope, '');
  /** The register of the day shown, as it came from the API. */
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
    // the same day (coming back from a dialog): nothing to fetch (rule 17)
    if (this.loadedFor() !== this.signature()) this.afterCommit(() => this.load());
    else if (this.scope.loading) this.afterCommit(() => this.dropLoad()); // Back in the middle of another load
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

  /** Today's register, if it is the one shown and it is open (the dialogs operate on it). */
  get openRegister(): CashSummary | undefined {
    return this.scope.isToday && this.shown?.closing === null ? this.shown : undefined;
  }

  /** Whoever changed the register (withdrawal, closing) notifies: fetches again. */
  refresh(): void {
    this.load();
  }

  // :: Actions

  protected async onSelectDate(iso: string): Promise<void> {
    const date = readIsoDate(iso);
    if (!date || date > this.scope.today) return;
    const next = date === this.scope.today ? undefined : date;
    if (next === this.scope.date) return;
    this.scope.date = next;
    this.load();
    this.updateHistory(); // same place: state + updateHistory (rule 7)
  }

  /**
   * The day turned over with the register open on screen: "today" moves to the new day, and the screen with no date in the address shows
   * that day's register. With a dialog on top (withdrawal, closing), nothing changes now: coming back rereads the clock.
   */
  protected async onNewDay(today: string): Promise<void> {
    if (this.app.lastPlace !== CashKeys.place || today === this.scope.today) return;
    this.scope.today = today;
    if (this.scope.date === today) {
      this.scope.date = undefined; // the chosen date became today: leaves the address, in place
      this.updateHistory({ replace: true });
    }
    if (this.loadedFor() !== this.signature()) this.load();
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
      await new CashRegisterCreate({ fields: { unitId: this.unitId(), opening } }).run(apiSession());
    } catch (caught) {
      const message = apiFailureMessage(caught);
      if (message === undefined) throw caught;
      this.scope.openError = message;
      return;
    } finally {
      this.scope.openingBusy = false;
    }
    this.load();
  }

  protected async onMovement(): Promise<void> {
    await new CashWithdrawalKeys(this.app).flip();
  }

  protected async onCloseRegister(): Promise<void> {
    await new CashClosingKeys(this.app).flip();
  }

  protected async onRetry(): Promise<void> {
    this.load();
  }

  // :: Loading

  private unitId(): number {
    return this.shell?.unitId ?? 0;
  }

  private signature(): string {
    return `${this.unitId()}:${this.scope.day}`;
  }

  /** The day's register and the history (the day may be older than the history); reads nothing of the scope. */
  private async fetch(unitId: number, day: string): Promise<{ day: CashSummary | undefined; history: CashSummary[] }> {
    const [history, ofDay] = await Promise.all([registersOf(unitId), registersOf(unitId, day)]);
    return { day: ofDay[0], history };
  }

  /**
   * Fetches the day's register and the history, an action whose answer comes in a keyed deliver (rule 19): the loading
   * state is written in its turn, the date stays clickable while the requests are on their way, and the last load asked
   * for wins (an answer for a previous day, or its failure, never writes over the current one). From the flip
   * (`afterCommit`), from an action or from a dialog that changed the register (`refresh`): the same load.
   */
  private readonly load = this.action((): void => {
    const signature = this.signature();
    const unitId = this.unitId();
    const day = this.scope.day;
    this.scope.loading = true;
    this.scope.error = undefined;
    void this.deliver(
      REGISTER_LOAD,
      () => this.fetch(unitId, day),
      (result) => this.show(result, signature),
      (caught) => this.fail(caught),
    );
  }, 'load');

  private show(result: { day: CashSummary | undefined; history: CashSummary[] }, signature: string): void {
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

  /**
   * Discards the load in flight (it was for another address): a newer deliver under the key, with nothing to fetch,
   * drops its answer and its failure. The loading state is written in this action's turn.
   */
  private readonly dropLoad = this.action((): void => {
    this.scope.loading = false;
    void this.deliver(REGISTER_LOAD, Promise.resolve(), () => undefined);
  }, 'dropLoad');

  private fail(caught: unknown): void {
    this.scope.loading = false;
    const message = apiFailureMessage(caught);
    if (message === undefined) throw caught;
    this.loadedFor('');
    this.scope.error = message;
  }
}
