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
  /** Campo, e não só das keys: lido das keys em applyParameters, mas o release() precisa dele para tirar o diálogo. */
  private dialogSlot: ScopeSlot = NOOP_VOID;
  private readonly form: CustomerForm;

  constructor(app: RootPresenter) {
    // fora do diário: ver NEW_SCOPE_NOTE em modules/links.ts
    super(
      app,
      untracked(() => new CustomerNewScope()),
    );
    this.form = new CustomerForm(this);
  }

  override release(): void {
    // sem isso, o diálogo continua desenhado depois de sair do caminho (regra 12); mas só se o slot
    // ainda é dele: de um diálogo a outro, o novo já o ocupa quando este sai (ver modules/links.ts)
    if (this.app.scope.dialog === this.scope) this.dialogSlot(undefined);
    super.release();
  }

  override async applyParameters(intent: FlipIntent, initialization: boolean, _last: boolean): Promise<boolean> {
    const keys = new CustomerNewKeys(this.app, intent);
    // em toda chamada: quem decide o slot é o nível de cima (regra 1)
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

  /** Volta à lista, como ela está (keys a partir do estado). */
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
