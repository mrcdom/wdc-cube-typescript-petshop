/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Scope of the customer form: the same in the new registration (dialog) and in the record's "Data" tab.
 */
import { t } from '../../../../i18n/i18n';
import { Observable, observe, Scope } from 'wdc-cube';
import { AddressFormScope } from '../../../../components/address-form/address-form.scope';
import { CustomerPickerScope } from '../../../../components/customer-picker/customer-picker.scope';
import { isValidCpf, isValidEmail, isValidPhone, onlyDigits } from './customer-rules';

/** A unit to choose. */
export interface UnitChoice {
  id: number;
  label: string;
}

/** Customer form. */
@Observable
export class CustomerFormScope extends Scope {
  @observe() name = '';
  /** CPF, digits only. */
  @observe() cpf = '';
  /** Main phone, digits only. */
  @observe() phone = '';
  /** Another phone (optional), digits only. */
  @observe() phone2 = '';
  @observe() email = '';
  @observe() marketing = false;
  @observe() unitId = 0;
  @observe() units: UnitChoice[] = [];
  /** Address (component). */
  @observe() address?: AddressFormScope;
  /** Who referred (component). */
  @observe() referrer?: CustomerPickerScope;
  @observe() readOnly = false;
  /** Tried to save: the empty required fields start flagging. */
  @observe() submitted = false;
  @observe() saving = false;
  /** Changed since the last save. */
  @observe() dirty = false;
  /** Failure when saving (kept: explains the failure, rule 18). */
  @observe({ kept: true }) error?: string;

  onSyncName = Scope.SYNC_ACTION_STRING;
  onSyncCpf = Scope.SYNC_ACTION_STRING;
  onSyncPhone = Scope.SYNC_ACTION_STRING;
  onSyncPhone2 = Scope.SYNC_ACTION_STRING;
  onSyncEmail = Scope.SYNC_ACTION_STRING;
  onSyncMarketing = Scope.SYNC_ACTION_BOOLEAN;
  /** Choice of the unit (its id, one of `units`). */
  onSyncUnit = Scope.SYNC_ACTION_NUMBER;
  /** Saves (the owner decides what comes next). */
  onSave = Scope.ASYNC_ACTION;
  /** Gives up. */
  onCancel = Scope.ASYNC_ACTION;

  get nameError(): string | undefined {
    return this.errors(this.submitted).name;
  }

  get cpfError(): string | undefined {
    return this.errors(this.submitted).cpf;
  }

  get phoneError(): string | undefined {
    return this.errors(this.submitted).phone;
  }

  get phone2Error(): string | undefined {
    return this.errors(this.submitted).phone2;
  }

  get emailError(): string | undefined {
    return this.errors(this.submitted).email;
  }

  /** Position of the chosen unit. */
  get unitIndex(): number {
    return this.units.findIndex((unit) => unit.id === this.unitId);
  }

  /** The form (without the address) accepts saving. */
  get valid(): boolean {
    return Object.values(this.errors(true)).every((message) => !message);
  }

  /** The fields' marks; `strict` also flags the empty required ones (after trying to save). */
  private errors(strict: boolean): Record<'name' | 'cpf' | 'phone' | 'phone2' | 'email', string | undefined> {
    const name = this.name.trim();
    return {
      name: !name ? (strict ? t('customers.form.nameRequired') : undefined) : name.length < 3 ? t('customers.form.nameShort') : undefined,
      cpf: !this.cpf
        ? strict
          ? t('customers.form.cpfRequired')
          : undefined
        : this.cpf.length < 11
          ? strict
            ? t('customers.form.cpfLength')
            : undefined
          : isValidCpf(this.cpf)
            ? undefined
            : t('customers.form.cpfInvalid'),
      phone: !this.phone
        ? strict
          ? t('customers.form.phoneRequired')
          : undefined
        : isValidPhone(this.phone) || !strict
          ? undefined
          : t('customers.form.phoneInvalid'),
      phone2: !this.phone2 || isValidPhone(this.phone2) || !strict ? undefined : t('customers.form.phoneInvalid'),
      email: !this.email.trim() || isValidEmail(this.email) ? undefined : t('customers.form.emailInvalid'),
    };
  }

  /** Phones to save. */
  get phones(): string[] {
    return [this.phone, this.phone2].map(onlyDigits).filter(Boolean);
  }
}
