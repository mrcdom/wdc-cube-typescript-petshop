/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Aba "Dados" da ficha do tutor: o formulário do cadastro, salvo no lugar (a ficha continua). A aba É o
 * formulário (`CustomerForm`, filho da ficha), com o salvar e o contrato das abas.
 */
import { ApiError } from '../../../../../domain/index';
import { CustomerForm } from '../customer-form';
import type { CustomerFormScope } from '../customer-form.scope';
import type { CustomerDetailKeys } from './customer-detail.key';
import type { CustomerDetailPresenter } from './customer-detail.presenter';
import type { CustomerTabPresenter } from './customer-tab';
import { apiSession } from '../../../../../infra/index';
import { type CustomerRow, CustomerUpdate } from 'petshop-shared-api';

/** Perfis que alteram o cadastro do tutor. */
const WRITERS = ['manager', 'receptionist', 'cashier'];

/** Aba "Dados". */
export class CustomerDataTabPresenter extends CustomerForm implements CustomerTabPresenter<CustomerFormScope> {
  private row: CustomerRow | undefined;

  constructor(private readonly detail: CustomerDetailPresenter) {
    super(detail);
    this.scope.onSave = this.action(() => this.onSave());
    this.scope.onCancel = this.action(async () => this.onCancel());
  }

  async applyParameters(_keys: CustomerDetailKeys, initialization: boolean): Promise<void> {
    if (initialization) this.setReadOnly(!WRITERS.includes(this.detail.app.session?.user.profile ?? ''));
  }

  publishParameters(_keys: CustomerDetailKeys): void {
    // no parameter of its own
  }

  showCustomer(row: CustomerRow): void {
    // um recarregamento do mesmo tutor não apaga o que está sendo editado
    if (this.row?.id === row.id && this.scope.dirty) return;
    this.row = row;
    this.show(row, this.detail.app.session, row.unitId);
  }

  private async onSave(): Promise<void> {
    const form = this.scope;
    const row = this.row;
    if (!row || form.saving || !this.submit()) return;
    form.saving = true;
    form.error = undefined;
    try {
      const saved = (await new CustomerUpdate().id(row.id).fields(this.read()).run(apiSession())).customer;
      form.dirty = false;
      this.row = saved;
      this.detail.showCustomer(saved); // o cabeçalho e as outras abas seguem
    } catch (caught) {
      if (caught instanceof ApiError && (caught.status === 409 || caught.status === 422 || caught.status === 400)) {
        form.error = caught.message;
      } else {
        throw caught;
      }
    } finally {
      form.saving = false;
    }
  }

  private onCancel(): void {
    if (this.row) this.show(this.row, this.detail.app.session, this.row.unitId);
  }
}
