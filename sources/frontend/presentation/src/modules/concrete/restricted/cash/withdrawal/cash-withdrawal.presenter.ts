/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Presenter de `/store/cash/withdrawal` (Sangria ou suprimento): registra o movimento no caixa aberto
 * de hoje e avisa a tela do caixa. Cancelar não avisa.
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

/** Diálogo de sangria ou suprimento. */
export class CashWithdrawalPresenter extends CubePresenter<RootPresenter, CashWithdrawalScope> {
  /** A field, not only in the keys: read from the keys in applyParameters, but release() needs it to remove the dialog. */
  private dialogSlot: ScopeSlot = NOOP_VOID;
  private shell?: RestrictedPresenter;
  /** A unidade do caixa à mostra: o diálogo é do caixa dela. */
  private unitId = 0;
  private cashScreen?: CashPresenter;
  /** O caixa aberto de hoje, como veio da API. */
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
    // em toda chamada: o slot, a casca e a tela do caixa vêm do nível de cima (regra 1)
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
      // a casca trocou a unidade: este caixa é o da outra; volta à tela do caixa, já na unidade nova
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
      await new CashMovementCreate().id(register.id).kind(MOVEMENT_KINDS[this.scope.kindIndex]!).amount(amount).note(this.scope.note.trim()).run(apiSession());
    } catch (caught) {
      const message = apiFailureMessage(caught);
      if (message === undefined) throw caught;
      this.scope.error = message;
      return;
    } finally {
      this.scope.saving = false;
    }
    // quem mudou o caixa avisa a tela; depois fecha
    await this.cashScreen?.refresh();
    await new CashKeys(this.app).flip();
  }

  /** Volta ao caixa, como ele está (keys a partir do estado); nada mudou, nada a avisar. */
  protected async onClose(): Promise<void> {
    await new CashKeys(this.app).flip();
  }

  /** O caixa aberto de hoje (o desta unidade), lido pelo próprio diálogo: um link colado chega antes da tela. */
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
