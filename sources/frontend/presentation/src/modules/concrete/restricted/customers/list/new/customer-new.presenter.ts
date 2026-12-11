/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Presenter de `/store/customers/list/new` (Novo tutor): o formulário do tutor num diálogo sobre a
 * lista. Salvar leva à ficha do tutor novo, na aba de pets (o passo seguinte é cadastrar o pet);
 * cancelar volta à lista como estava, sem recarregar (regra 17).
 */
import { CubePresenter, NOOP_VOID, untracked, type FlipIntent, type ScopeSlot } from 'wdc-cube';
import { ApiError } from '../../../../../../domain/index';
import type { RootPresenter } from '../../../../../root.presenter';
import { CustomerForm } from '../../customer-form';
import { CustomerDetailKeys } from '../../detail/customer-detail.key';
import { CustomerListKeys } from '../customer-list.key';
import { CustomerNewKeys } from './customer-new.key';
import { CustomerNewScope } from './customer-new.scope';
import { apiSession } from '../../../../../../infra/index';
import { CustomerCreate } from 'petshop-shared-api';

/** Diálogo novo tutor. */
export class CustomerNewPresenter extends CubePresenter<RootPresenter, CustomerNewScope> {
  /** A field, not only in the keys: read from the keys in applyParameters, but release() needs it to remove the dialog. */
  private dialogSlot: ScopeSlot = NOOP_VOID;
  private readonly form: CustomerForm;

  constructor(app: RootPresenter) {
    // outside the journal: see NEW_SCOPE_NOTE in modules/links.ts
    super(
      app,
      untracked(() => new CustomerNewScope()),
    );
    this.form = new CustomerForm(this);
  }

  override release(): void {
    // without this, the dialog stays drawn after leaving the path (rule 12); but only if the slot
    // is still its own: from one dialog to another, the new one already holds it when this one leaves (see modules/links.ts)
    if (this.app.scope.dialog === this.scope) this.dialogSlot(undefined);
    super.release();
  }

  override async applyParameters(intent: FlipIntent, initialization: boolean, _last: boolean): Promise<boolean> {
    const keys = new CustomerNewKeys(this.app, intent);
    // on every call: the level above decides the slot (rule 1)
    this.dialogSlot = keys.dialogSlot;
    if (initialization) {
      this.scope.onClose = this.action(this.onClose);
      this.form.scope.onSave = this.action(this.onSave);
      this.form.scope.onCancel = this.scope.onClose;
      this.scope.form = this.form.scope;
      this.form.show(undefined, this.app.session, keys.owner?.unitId ?? 0);
    }
    this.dialogSlot(this.scope);
    return true;
  }

  /** Back to the list, as it is (keys from the state). */
  protected async onClose(): Promise<void> {
    await new CustomerListKeys(this.app).flip();
  }

  protected async onSave(): Promise<void> {
    const form = this.form.scope;
    if (form.saving || !this.form.submit()) return;
    form.saving = true;
    form.error = undefined;
    try {
      const created = (await new CustomerCreate().fields(this.form.read()).run(apiSession())).customer;
      form.dirty = false;
      const keys = new CustomerDetailKeys(this.app);
      keys.customer = created.id;
      keys.tab = 'pets';
      keys.row = created; // atributo: a ficha abre sem esperar a rede
      await keys.flip();
    } catch (caught) {
      // conflito (CPF repetido) e campo recusado ficam no formulário; o resto é inesperado
      if (caught instanceof ApiError && (caught.status === 409 || caught.status === 422 || caught.status === 400)) {
        form.error = caught.message;
      } else {
        throw caught;
      }
    } finally {
      form.saving = false;
    }
  }
}
