/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Writes an API row's display fields (`customerRowFields`) to a grid row's scope — a new one or the one reused for
 * the same customer (rule 16: all the fields, always, so a reused row inherits nothing of the previous load). Receives
 * the row's scope EXPLICITLY from the list's presenter, which binds its action.
 */
import type { CustomerRow } from 'petshop-shared-api';
import { customerRowFields } from '../customers-table';
import type { CustomerRowScope } from './customer-list.scope';

/** The row's fields in its scope; the customer's id. */
export function writeCustomerRow(scope: CustomerRowScope, row: CustomerRow): number {
  const fields = customerRowFields(row);
  scope.identity = fields.id;
  // all the fields, always (rule 16)
  scope.name = fields.name;
  scope.cpfLabel = fields.cpfLabel;
  scope.phoneLabel = fields.phoneLabel;
  scope.email = fields.email;
  scope.unitName = fields.unitName;
  scope.petCount = fields.petCount;
  scope.situation = fields.situation;
  scope.situationLabel = fields.situationLabel;
  scope.balance = fields.balance;
  scope.balanceLabel = fields.balanceLabel;
  scope.sinceLabel = fields.sinceLabel;
  return fields.id;
}
