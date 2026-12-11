/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * O formulário do tutor, peça da área de tutores usada em dois lugares (o cadastro novo e a aba
 * "Dados" da ficha): o estado do formulário, os componentes de endereço e de indicação, e a leitura
 * do que salvar. Não tem place: quem hospeda decide quando mostrar, salvar e sair. É filho de quem o
 * hospeda e dono dos dois componentes (liberados com ele).
 */
import { t } from '../../../../i18n/i18n';
import { ChildPresenter, untracked, type IChildOwner } from 'wdc-cube';
import { AddressFormPresenter } from '../../../../components/address-form/address-form.presenter';
import { CustomerPickerPresenter, customerOptionLabel } from '../../../../components/customer-picker/customer-picker.presenter';
import type { Session } from '../../../../domain/index';
import { CustomerFormScope } from './customer-form.scope';
import { onlyDigits, phoneDigits } from './customer-rules';
import { apiSession } from '../../../../infra/index';
import { type CustomerFields, CustomerGet, type CustomerRow } from 'petshop-shared-api';

/** Formulário do tutor. */
export class CustomerForm extends ChildPresenter<IChildOwner, CustomerFormScope> {
  readonly address: AddressFormPresenter;
  readonly referrer: CustomerPickerPresenter;
  /** O tutor mostrado (para a indicação não oferecer o próprio). */
  private customerId: number | undefined;
  private referredBy: number | null = null;
  private readonly describeReferrer: () => Promise<void>;

  /** @param owner - Quem hospeda (o cadastro novo ou a aba "Dados" da ficha). */
  constructor(owner: IChildOwner) {
    // new object: outside the flip journal (see NEW_SCOPE_NOTE in modules/links.ts)
    super(
      owner,
      untracked(() => new CustomerFormScope()),
    );
    const scope = this.scope;
    this.address = new AddressFormPresenter(this);
    this.referrer = new CustomerPickerPresenter(this, {
      onChange: async (id: number) => this.pickReferrer(id),
      onClear: async () => this.pickReferrer(null),
      exclude: () => this.customerId,
    });
    this.referrer.scope.caption = t('customers.form.referredBy');
    this.referrer.scope.emptyText = t('customers.form.referrerEmpty');
    scope.address = this.address.scope;
    scope.referrer = this.referrer.scope;
    this.describeReferrer = this.action(async () => this.loadReferrerLabel());

    // espelhos da digitação: imediatos, fora do diário, sem histórico (regra 18)
    // só uma mudança de fato marca o rascunho (o campo ecoa o valor ao ser ligado)
    const snapshot = () => [scope.name, scope.cpf, scope.phone, scope.phone2, scope.email, scope.marketing, scope.unitId].join('|');
    const mirror = (write: () => void) =>
      untracked(() => {
        const before = snapshot();
        write();
        if (snapshot() !== before) scope.dirty = true;
      });
    scope.onSyncName = (text) => mirror(() => (scope.name = text.slice(0, 80)));
    scope.onSyncCpf = (text) => mirror(() => (scope.cpf = onlyDigits(text).slice(0, 11)));
    scope.onSyncPhone = (text) => mirror(() => (scope.phone = phoneDigits(text)));
    scope.onSyncPhone2 = (text) => mirror(() => (scope.phone2 = phoneDigits(text)));
    scope.onSyncEmail = (text) => mirror(() => (scope.email = text.trim().slice(0, 120)));
    scope.onSyncMarketing = (value) => mirror(() => (scope.marketing = value));
    scope.onSyncUnit = (index) => mirror(() => (scope.unitId = scope.units[index]?.id ?? scope.unitId));
  }

  /** Mostra um tutor (ou o formulário vazio, com a unidade padrão), e as unidades da sessão. */
  show(row: CustomerRow | undefined, session: Session | undefined, unitId: number): void {
    const scope = this.scope;
    this.customerId = row?.id;
    scope.units = (session?.units ?? []).map((unit) => ({ id: unit.id, label: `${unit.name} (${unit.state})` }));
    scope.name = row?.name ?? '';
    scope.cpf = row?.cpf ?? '';
    scope.phone = row?.phones[0] ?? '';
    scope.phone2 = row?.phones[1] ?? '';
    scope.email = row?.email ?? '';
    scope.marketing = row?.marketing ?? false;
    scope.unitId = row?.unitId ?? unitId;
    scope.submitted = false;
    scope.dirty = false;
    scope.error = undefined;
    this.address.show({ cep: row?.cep ?? '', address: row?.address ?? '' });
    this.referredBy = row?.referredBy ?? null;
    this.referrer.show(this.referredBy ?? undefined, '');
    // o que falta para ler (cidade do CEP, nome de quem indicou) entra na fila, sem segurar o dono
    this.address.complete();
    if (this.referredBy !== null) void this.describeReferrer();
  }

  /** Só leitura (perfil sem escrita). */
  setReadOnly(readOnly: boolean): void {
    this.scope.readOnly = readOnly;
    this.address.setReadOnly(readOnly);
    this.referrer.setReadOnly(readOnly);
  }

  /** Marca a tentativa de salvar; devolve se dá para salvar. */
  submit(): boolean {
    this.scope.submitted = true;
    const addressOk = this.address.submit();
    return this.scope.valid && addressOk;
  }

  /** Os campos a salvar. */
  read(): CustomerFields {
    const scope = this.scope;
    const { cep, address } = this.address.read();
    return {
      name: scope.name.trim(),
      cpf: scope.cpf,
      phones: scope.phones,
      email: scope.email.trim(),
      cep,
      address,
      referredBy: this.referredBy,
      marketing: scope.marketing,
      unitId: scope.unitId,
    };
  }

  private async pickReferrer(id: number | null): Promise<void> {
    this.referredBy = id;
    untracked(() => (this.scope.dirty = true));
  }

  private async loadReferrerLabel(): Promise<void> {
    const id = this.referredBy;
    if (id === null) return;
    const row = (await new CustomerGet().id(id).run(apiSession())).customer;
    if (this.referredBy === id) this.referrer.show(id, customerOptionLabel(row));
  }
}
