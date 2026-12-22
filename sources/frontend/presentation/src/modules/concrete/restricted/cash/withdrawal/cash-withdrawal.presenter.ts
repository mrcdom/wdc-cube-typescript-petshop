/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Presenter of `/store/cash/withdrawal` (Withdrawal or top-up): records the movement in today's open
 * register and notifies the cash register screen. Cancelling does not notify.
 */
import { CubePresenter, NOOP_VOID, untracked, type FlipIntent, type ScopeSlot } from 'wdc-cube';
import { CashMovementCreate, type CashSummary } from 'petshop-shared-api';
import { apiSession } from '../../../../../infra/index';
import type { RootPresenter } from '../../../../root.presenter';
import type { RestrictedPresenter } from '../../restricted.presenter';
import { apiFailureMessage } from '../../sales/sale-tasks';
import { CashKeys } from '../cash.key';
import { todayIso } from '../cash-lines';
import { registersOf, type CashPresenter } from '../cash.presenter';
import { CashWithdrawalKeys } from './cash-withdrawal.key';
import { CashWithdrawalScope, MOVEMENT_KINDS, MOVEMENT_NOTE_MAX } from './cash-withdrawal.scope';

/** Withdrawal or top-up dialog. */
export class CashWithdrawalPresenter extends CubePresenter<RootPresenter, CashWithdrawalScope> {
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
      untracked(() => new CashWithdrawalScope()),
    );
  }

  override release(): void {
    // without this, the dialog stays drawn after leaving the path (rule 12); but only if the slot
    // is still its own: from one dialog to another, the new one already holds it when this one leaves (see modules/links.ts)
    if (this.app.scope.dialog === this.scope) this.dialogSlot(undefined);
    super.release();
  }

  override async applyParameters(intent: FlipIntent, initialization: boolean, _last: boolean): Promise<boolean> {
    const keys = new CashWithdrawalKeys(this.app, intent);
    // on every call: the slot, the shell and the cash register screen come from the level above (rule 1)
    this.dialogSlot = keys.dialogSlot;
    this.shell = keys.owner;
    this.cashScreen = keys.cashScreen;
    if (initialization) {
      this.unitId = this.shell?.unitId ?? 0;
      this.scope.onSelectKind = this.action(this.onSelectKind);
      this.scope.onSyncAmount = (text) => untracked(() => (this.scope.amountText = text));
      this.scope.onSyncNote = (text) => untracked(() => (this.scope.note = text.slice(0, MOVEMENT_NOTE_MAX)));
      this.scope.onSave = this.action(this.onSave);
      this.scope.onClose = this.action(this.onClose);
      this.afterCommit(() => this.startLoad());
    }
    if ((this.shell?.unitId ?? 0) !== this.unitId) {
      // the shell switched the unit: this register belongs to the other one; back to the cash register screen, already on the new unit
      await this.app.flipToIntent(intent.redirect(CashKeys.place));
      return false;
    }
    this.dialogSlot(this.scope);
    return true;
  }

  protected async onSelectKind(index: number): Promise<void> {
    if (index === 0 || index === 1) this.scope.kindIndex = index;
  }

  protected async onSave(): Promise<void> {
    const register = this.register;
    const amount = this.scope.amount;
    if (!register || !amount || !this.scope.canSave) return;
    this.scope.saving = true;
    this.scope.error = '';
    try {
      await new CashMovementCreate({ id: register.id, fields: { kind: MOVEMENT_KINDS[this.scope.kindIndex]!, amount, note: this.scope.note.trim() } }).run(
        apiSession(),
      );
    } catch (caught) {
      const message = apiFailureMessage(caught);
      if (message === undefined) throw caught;
      this.scope.error = message;
      return;
    } finally {
      this.scope.saving = false;
    }
    // whoever changed the register notifies the screen; then closes, in place of the dialog
    this.cashScreen?.refresh();
    await new CashKeys(this.app).flip({ replace: true });
  }

  /** Back to the register, as it is (keys from the state); nothing changed, nothing to notify. */
  protected async onClose(): Promise<void> {
    await new CashKeys(this.app).flip({ replace: true }); // closing: in place of the dialog, as Back would
  }

  /** Today's open register (this unit's), read by the dialog itself: a pasted link arrives before the screen. */
  private startLoad(): void {
    void this.deliver(
      registersOf(this.unitId, todayIso()),
      (registers) => {
        this.register = registers.find((register) => register.closing === null);
        this.scope.drawer = this.register?.expected;
      },
      (caught) => {
        const message = apiFailureMessage(caught);
        if (message === undefined) throw caught;
        this.scope.error = message;
      },
    );
  }
}
