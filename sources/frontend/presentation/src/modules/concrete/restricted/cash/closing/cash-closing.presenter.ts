/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Presenter of `/store/cash/closing` (Cash register closing). The step goes in the address; the count is
 * transient state kept in the browser (sessionStorage, per register): an F5 in the middle of the check
 * does not lose what was counted, and the link sent to another person does not carry anybody's count.
 */
import { CashRegisterClose, type CashSummary } from 'petshop-shared-api';
import { CubePresenter, NOOP_VOID, untracked, type FlipIntent, type ScopeSlot } from 'wdc-cube';
import { apiSession, readStored, writeStored } from '../../../../../infra/index';
import { t } from '../../../../../i18n/i18n';
import type { RootPresenter } from '../../../../root.presenter';
import type { RestrictedPresenter } from '../../restricted.presenter';
import { apiFailureMessage } from '../../sales/sale-tasks';
import { CashKeys } from '../cash.key';
import { methodLinesOf, movementTotal, todayIso } from '../cash-lines';
import { registersOf, type CashPresenter } from '../cash.presenter';
import { CashClosingKeys } from './cash-closing.key';
import { CashClosingScope, CLOSING_STEP_COUNT, DENOMINATIONS } from './cash-closing.scope';

/** Largest accepted quantity of a bill/coin. */
const MAX_COUNT = 9999;

/** Key of a register's stored count. */
const countKey = (registerId: number) => `petshop:cash:count:${registerId}`;

/** Cash register closing dialog. */
export class CashClosingPresenter extends CubePresenter<RootPresenter, CashClosingScope> {
  /** A field, not only in the keys: read from the keys in applyParameters, but release() needs it to remove the dialog. */
  private dialogSlot: ScopeSlot = NOOP_VOID;
  private shell?: RestrictedPresenter;
  /** The unit of the register on show: the dialog belongs to its register. */
  private unitId = 0;
  private cashScreen?: CashPresenter;
  /** Today's open register, as it came from the API. */
  private register: CashSummary | undefined;

  constructor(app: RootPresenter) {
    // outside the journal: see NEW_SCOPE_NOTE in modules/links.ts
    super(
      app,
      untracked(() => new CashClosingScope()),
    );
  }

  override release(): void {
    // without this, the dialog stays drawn after leaving the path (rule 12); but only if the slot
    // is still its own: from one dialog to another, the new one already holds it when this one leaves (see modules/links.ts)
    if (this.app.scope.dialog === this.scope) this.dialogSlot(undefined);
    super.release();
  }

  override async applyParameters(intent: FlipIntent, initialization: boolean, _last: boolean): Promise<boolean> {
    const keys = new CashClosingKeys(this.app, intent);
    // on every call: the slot, the shell and the cash register screen come from the level above (rule 1)
    this.dialogSlot = keys.dialogSlot;
    this.shell = keys.owner;
    this.cashScreen = keys.cashScreen;
    if (initialization) {
      this.unitId = this.shell?.unitId ?? 0;
      this.scope.onGoStep = this.action(this.onGoStep);
      this.scope.onSyncCount = (index, text) => untracked(() => this.setCount(index, text));
      this.scope.onAcknowledge = this.action(this.onAcknowledge);
      this.scope.onForce = this.action(this.onForce);
      this.scope.onClear = this.action(this.onClear);
      this.scope.onConfirm = this.action(this.onConfirm);
      this.scope.onClose = this.action(this.onClose);
      this.afterCommit(() => this.startLoad());
    }
    if ((this.shell?.unitId ?? 0) !== this.unitId) {
      // the shell switched the unit: this register belongs to the other one; back to the cash register screen, already on the new unit
      await this.app.flipToIntent(intent.redirect(CashKeys.place));
      return false;
    }
    this.scope.step = keys.step;
    this.dialogSlot(this.scope);
    return true;
  }

  override publishParameters(intent: FlipIntent): void {
    const keys = new CashClosingKeys(this.app, intent);
    keys.step = this.scope.step;
  }

  // :: Actions

  /** Goes to the requested step; moving past the discrepancy requires acknowledging it. */
  protected async onGoStep(step: number): Promise<void> {
    const target = Math.min(Math.max(1, Math.trunc(step) || 1), CLOSING_STEP_COUNT);
    if (target === this.scope.step) return;
    if (target > 3 && this.scope.difference !== 0 && !this.scope.acknowledged) {
      this.scope.stepError = t('cash.closing.ackFirst');
      if (this.scope.step === 3) return;
      this.scope.step = 3;
      this.updateHistory();
      return;
    }
    this.scope.stepError = '';
    this.scope.step = target;
    this.updateHistory(); // same place: state + updateHistory (rule 7)
  }

  protected async onAcknowledge(value: boolean): Promise<void> {
    this.scope.acknowledged = value;
    if (value) this.scope.stepError = '';
  }

  protected async onForce(value: boolean): Promise<void> {
    this.scope.force = value;
  }

  protected async onClear(): Promise<void> {
    this.scope.counts = DENOMINATIONS.map(() => 0);
    this.scope.acknowledged = false;
    if (this.register) writeStored('session', countKey(this.register.id), undefined);
  }

  protected async onConfirm(): Promise<void> {
    const register = this.register;
    if (!register || !this.scope.canConfirm) return;
    if (this.scope.draftsWarning && !this.scope.force) return;
    this.scope.saving = true;
    this.scope.error = '';
    try {
      await new CashRegisterClose({ id: register.id, fields: { counted: this.scope.counted, force: this.scope.force } }).run(apiSession());
    } catch (caught) {
      const message = apiFailureMessage(caught);
      if (message === undefined) throw caught;
      // open sales in the day: the server asks for confirmation ("force"); decides by the code, not by the text
      if (CashRegisterClose.Errors.DraftSales.is(caught)) this.scope.draftsWarning = message;
      else this.scope.error = message;
      return;
    } finally {
      this.scope.saving = false;
    }
    writeStored('session', countKey(register.id), undefined);
    // whoever changed the register notifies the screen; then closes, in place of the dialog
    this.cashScreen?.refresh();
    await new CashKeys(this.app).flip({ replace: true });
  }

  /** Back to the register, as it is; nothing changed, nothing to notify (the count stays stored). */
  protected async onClose(): Promise<void> {
    await new CashKeys(this.app).flip({ replace: true }); // closing: in place of the dialog, as Back would
  }

  // :: Counting and loading

  /** Mirror of the typing of a quantity (outside the journal, rule 18), stored in the browser. */
  private setCount(index: number, text: string): void {
    if (index < 0 || index >= DENOMINATIONS.length) return;
    const digits = text.replace(/\D/g, '');
    const count = Math.min(digits ? Number(digits) : 0, MAX_COUNT);
    if (this.scope.counts[index] === count) return;
    const counts = [...this.scope.counts];
    counts[index] = count;
    this.scope.counts = counts;
    if (this.register) writeStored('session', countKey(this.register.id), JSON.stringify(counts));
  }

  private startLoad(): void {
    this.scope.loading = true;
    void this.deliver(
      registersOf(this.unitId, todayIso()),
      (registers) => {
        this.scope.loading = false;
        const register = registers.find((candidate) => candidate.closing === null);
        this.register = register;
        if (!register) {
          this.scope.error = t('cash.closing.noRegister');
          return;
        }
        this.scope.opening = register.opening;
        this.scope.cashSales = register.cashSales;
        this.scope.supplies = movementTotal(register.movements, 'top_up');
        this.scope.withdrawals = movementTotal(register.movements, 'withdrawal');
        this.scope.expected = register.expected;
        this.scope.methods = methodLinesOf(register);
        this.scope.counts = restoredCounts(readStored('session', countKey(register.id)));
      },
      (caught) => {
        this.scope.loading = false;
        const message = apiFailureMessage(caught);
        if (message === undefined) throw caught;
        this.scope.error = message;
      },
    );
  }
}

/** The stored count, checked (it is outside input: storage may hold anything). */
function restoredCounts(raw: string | undefined): number[] {
  let parsed: unknown;
  try {
    parsed = raw ? JSON.parse(raw) : undefined;
  } catch {
    parsed = undefined;
  }
  return DENOMINATIONS.map((_, index) => {
    const value = Array.isArray(parsed) ? Number(parsed[index]) : 0;
    return Number.isInteger(value) && value >= 0 ? Math.min(value, MAX_COUNT) : 0;
  });
}
