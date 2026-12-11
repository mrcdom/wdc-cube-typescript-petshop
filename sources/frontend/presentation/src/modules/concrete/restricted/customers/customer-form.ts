/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The customer form, a piece of the customers area used in two places (the new registration and the record's
 * "Data" tab): the form state, the address and referral components, and reading
 * what to save. It has no place: the host decides when to show, save and leave. It is a child of its
 * host and owner of the two components (released with it).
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

/** Customer form. */
export class CustomerForm extends ChildPresenter<IChildOwner, CustomerFormScope> {
  readonly address: AddressFormPresenter;
  readonly referrer: CustomerPickerPresenter;
  /** The customer shown (so the referral does not offer the customer themselves). */
  private customerId: number | undefined;
  private referredBy: number | null = null;
  private readonly describeReferrer: () => Promise<void>;

  /** @param owner - The host (the new registration or the record's "Data" tab). */
  constructor(owner: IChildOwner) {
    // new object: outside the flip journal (see NEW_SCOPE_NOTE in modules/links.ts)
    super(
      owner,
      untracked(() => new CustomerFormScope()),
    );
    const scope = this.scope;
    // the address belongs to the draft too: a change in it marks the form (the Save button)
    this.address = new AddressFormPresenter(this, { onChange: () => (scope.dirty = true) });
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

    // mirrors of the typing: immediate, outside the journal, no history (rule 18)
    // only an actual change marks the draft (the field echoes the value when bound)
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
    // the id of the chosen unit; one that is not among the session's units is ignored
    scope.onSyncUnit = (id) => mirror(() => (scope.unitId = scope.units.some((unit) => unit.id === id) ? id : scope.unitId));
  }

  /** Shows a customer (or the empty form, with the default unit), and the session's units. */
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
    // what is still missing for display (the CEP's city, the referrer's name) enters the queue, without holding the owner
    this.address.complete();
    if (this.referredBy !== null) void this.describeReferrer();
  }

  /** Read-only (profile without write access). */
  setReadOnly(readOnly: boolean): void {
    this.scope.readOnly = readOnly;
    this.address.setReadOnly(readOnly);
    this.referrer.setReadOnly(readOnly);
  }

  /** Marks the save attempt; returns whether saving is possible. */
  submit(): boolean {
    this.scope.submitted = true;
    const addressOk = this.address.submit();
    return this.scope.valid && addressOk;
  }

  /** The fields to save. */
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
