/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Scope of the address form (CEP; customer, supplier, unit).
 */
import { Observable, observe, Scope } from 'wdc-cube';
import { formatCep } from '../../domain/index';
import { t } from '../../i18n/i18n';

/** Limit of the complement (the view's counter shows "n/80"). */
export const COMPLEMENT_MAX = 80;

/** Address form. */
@Observable
export class AddressFormScope extends Scope {
  /** CEP, digits only. */
  @observe() cep = '';
  @observe() street = '';
  @observe() number = '';
  @observe() complement = '';
  @observe() district = '';
  /** City and state: come from the CEP (read-only). */
  @observe() city = '';
  @observe() state = '';
  /** Looking up the CEP. */
  @observe() looking = false;
  /** The complete CEP was not found. */
  @observe() cepUnknown = false;
  /** Read-only (profile without write access). */
  @observe() readOnly = false;
  /** The owner asked to save: the empty required fields start flagging. */
  @observe() submitted = false;

  /** Mirrors of the typing (no guard). A complete CEP triggers the address lookup. */
  onSyncCep = Scope.SYNC_ACTION_STRING;
  onSyncStreet = Scope.SYNC_ACTION_STRING;
  onSyncNumber = Scope.SYNC_ACTION_STRING;
  onSyncComplement = Scope.SYNC_ACTION_STRING;
  onSyncDistrict = Scope.SYNC_ACTION_STRING;
  /** Looks up the CEP's address (guarded action). */
  onLookup = Scope.ASYNC_ACTION;

  /** CEP for display. */
  get cepLabel(): string {
    return formatCep(this.cep);
  }

  /** City/state for display. */
  get cityLabel(): string {
    return this.city ? `${this.city}/${this.state}` : '';
  }

  /** Mark of the CEP field. */
  get cepError(): string | undefined {
    if (this.cepUnknown) return t('components.address.cepNotFound');
    if (this.cep && this.cep.length !== 8) return t('components.address.cepDigits');
    return undefined;
  }

  /** Mark of the street field: required when there is a CEP. */
  get streetError(): string | undefined {
    return this.submitted && this.cep && !this.street.trim() ? t('components.address.streetRequired') : undefined;
  }

  /** Mark of the number field. */
  get numberError(): string | undefined {
    return this.submitted && this.street.trim() && !this.number.trim() ? t('components.address.numberRequired') : undefined;
  }

  /** The address is acceptable for saving (empty is too). */
  get valid(): boolean {
    return !this.cepError && !(this.cep && !this.street.trim()) && !(this.street.trim() && !this.number.trim());
  }
}
