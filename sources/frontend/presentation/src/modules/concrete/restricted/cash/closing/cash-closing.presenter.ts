/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Presenter de `/store/cash/closing` (Fechamento do caixa). O passo vai no endereço; a contagem é
 * estado transitório guardado no navegador (sessionStorage, por caixa): um F5 no meio da conferência
 * não perde o que foi contado, e o link enviado a outra pessoa não leva a contagem de ninguém.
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

/** Maior quantidade aceita de uma cédula/moeda. */
const MAX_COUNT = 9999;

/** Chave da contagem guardada de um caixa. */
const countKey = (registerId: number) => `petshop:caixa:contagem:${registerId}`;

/** Diálogo de fechamento do caixa. */
export class CashClosingPresenter extends CubePresenter<RootPresenter, CashClosingScope> {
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
    // em toda chamada: o slot, a casca e a tela do caixa vêm do nível de cima (regra 1)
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
      // a casca trocou a unidade: este caixa é o da outra; volta à tela do caixa, já na unidade nova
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

  /** Vai ao passo pedido; avançar além da divergência exige reconhecê-la. */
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
      await new CashRegisterClose().id(register.id).counted(this.scope.counted).force(this.scope.force).run(apiSession());
    } catch (caught) {
      const message = apiFailureMessage(caught);
      if (message === undefined) throw caught;
      // vendas em aberto no dia: o servidor pede confirmação ("force"); decide pelo código, não pelo texto
      if (CashRegisterClose.Errors.DraftSales.is(caught)) this.scope.draftsWarning = message;
      else this.scope.error = message;
      return;
    } finally {
      this.scope.saving = false;
    }
    writeStored('session', countKey(register.id), undefined);
    // quem mudou o caixa avisa a tela; depois fecha
    await this.cashScreen?.refresh();
    await new CashKeys(this.app).flip();
  }

  /** Volta ao caixa, como ele está; nada mudou, nada a avisar (a contagem fica guardada). */
  protected async onClose(): Promise<void> {
    await new CashKeys(this.app).flip();
  }

  // :: Contagem e carga

  /** Espelho da digitação de uma quantidade (fora do diário, regra 18), guardado no navegador. */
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

/** A contagem guardada, conferida (é entrada de fora: o armazenamento pode ter qualquer coisa). */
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
