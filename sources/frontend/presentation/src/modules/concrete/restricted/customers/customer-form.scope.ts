/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Scope do formulário do tutor: o mesmo no cadastro novo (diálogo) e na aba "Dados" da ficha.
 */
import { t } from '../../../../i18n/i18n';
import { Observable, observe, Scope } from 'wdc-cube';
import { AddressFormScope } from '../../../../components/address-form/address-form.scope';
import { CustomerPickerScope } from '../../../../components/customer-picker/customer-picker.scope';
import { isValidCpf, isValidEmail, isValidPhone, onlyDigits } from './customer-rules';

/** Uma unidade para escolher. */
export interface UnitChoice {
  id: number;
  label: string;
}

/** Formulário do tutor. */
@Observable
export class CustomerFormScope extends Scope {
  @observe() name = '';
  /** CPF, só dígitos. */
  @observe() cpf = '';
  /** Telefone principal, só dígitos. */
  @observe() phone = '';
  /** Outro telefone (opcional), só dígitos. */
  @observe() phone2 = '';
  @observe() email = '';
  @observe() marketing = false;
  @observe() unitId = 0;
  @observe() units: UnitChoice[] = [];
  /** Endereço (componente). */
  @observe() address?: AddressFormScope;
  /** Quem indicou (componente). */
  @observe() referrer?: CustomerPickerScope;
  @observe() readOnly = false;
  /** Tentou salvar: os obrigatórios vazios passam a acusar. */
  @observe() submitted = false;
  @observe() saving = false;
  /** Mudou desde o último salvo. */
  @observe() dirty = false;
  /** Falha ao salvar (mantida: explica a falha, regra 18). */
  @observe({ kept: true }) error?: string;

  onSyncName = Scope.SYNC_ACTION_STRING;
  onSyncCpf = Scope.SYNC_ACTION_STRING;
  onSyncPhone = Scope.SYNC_ACTION_STRING;
  onSyncPhone2 = Scope.SYNC_ACTION_STRING;
  onSyncEmail = Scope.SYNC_ACTION_STRING;
  onSyncMarketing = Scope.SYNC_ACTION_BOOLEAN;
  /** Escolha da unidade (posição em `units`). */
  onSyncUnit = Scope.SYNC_ACTION_NUMBER;
  /** Salva (o dono decide o que vem depois). */
  onSave = Scope.ASYNC_ACTION;
  /** Desiste. */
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

  /** Posição da unidade escolhida. */
  get unitIndex(): number {
    return this.units.findIndex((unit) => unit.id === this.unitId);
  }

  /** O formulário (sem o endereço) aceita salvar. */
  get valid(): boolean {
    return Object.values(this.errors(true)).every((message) => !message);
  }

  /** As marcas dos campos; `strict` acusa também os obrigatórios vazios (depois de tentar salvar). */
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

  /** Telefones a salvar. */
  get phones(): string[] {
    return [this.phone, this.phone2].map(onlyDigits).filter(Boolean);
  }
}
