/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Scope of `/store/customers/list/new` (New customer): the customer form in a dialog.
 */
import { t } from '../../../../../../i18n/i18n';
import { Observable, observe, Scope } from 'wdc-cube';
import type { CustomerFormScope } from '../../customer-form.scope';

/** New customer dialog (`/store/customers/list/new`). */
@Observable
export class CustomerNewScope extends Scope {
  /** Window title. */
  @observe() title = t('customers.list.new');
  /** The form. */
  @observe() form?: CustomerFormScope;

  /** Closes the dialog (back to the list, without reloading). */
  onClose = Scope.ASYNC_ACTION;
}
