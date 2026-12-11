/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Scope of `/store/customers/detail/delete` (Delete customer): the confirmation.
 */
import { t } from '../../../../../../i18n/i18n';
import { Observable, observe, Scope } from 'wdc-cube';
import type { CustomerDetailScope } from '../customer-detail.scope';

/** Delete customer dialog (`/store/customers/detail/delete`). */
@Observable
export class CustomerDeleteScope extends Scope {
  /** Window title. */
  @observe() title = t('customers.delete.title');
  /** Customer (from the address). */
  @observe() customer?: number;
  /**
   * The header of the record under the dialog: the name and the pet count are read from it, not
   * copied — on a pasted link, the record is still loading when the dialog opens.
   */
  @observe() card?: CustomerDetailScope;
  @observe() deleting = false;
  /** The profile can delete. */
  @observe() allowed = false;
  /** The deletion was refused (kept: explains the failure, rule 18). */
  @observe({ kept: true }) error?: string;

  /** Deletes for good. */
  onConfirm = Scope.ASYNC_ACTION;
  /** Closes the dialog (back to the record, without reloading). */
  onClose = Scope.ASYNC_ACTION;

  /** Customer name. */
  get name(): string {
    return this.card?.name ?? '';
  }

  get petCount(): number {
    return this.card?.petCount ?? 0;
  }

  /** The question text. */
  get question(): string {
    return t('customers.delete.question', { who: this.name || t('customers.delete.thisCustomer'), pets: this.petCount });
  }
}
