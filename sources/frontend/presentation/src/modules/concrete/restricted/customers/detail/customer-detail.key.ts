/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Keys of `/store/customers/detail` (Customer record): the place and the names it reads and writes.
 */
import { readChoice, readId } from '../../../../../domain/index';
import type { RootPresenter } from '../../../../root.presenter';
import { CustomersKeys } from '../customers.key';
import type { CustomerDetailPresenter } from './customer-detail.presenter';
import type { CustomerRow } from 'petshop-shared-api';

/** Prefix of this file's names — unique in the application. */
const PREFIX = 'cf';

/** Parameters: go to the address. Local code unique in THIS file. */
const P = {
  /** Customer. */
  customer: `${PREFIX}a`,
  /** Tab. */
  tab: `${PREFIX}b`,
} as const;

/** Attributes: do not go to the address. */
const A = {
  /** The row clicked in the list (data at hand: the record shows the header before the response). */
  row: `${PREFIX}c`,
  /** The record, for the inner places (the pet record notifies when it saves a pet). */
  detail: `${PREFIX}d`,
} as const;

/** Tabs of the customer record, in the bar's order (the first is the default). */
export const CUSTOMER_TABS = ['data', 'pets', 'history'] as const;

/** Tab of the customer record. */
export type CustomerTab = (typeof CUSTOMER_TABS)[number];

/** Keys of `/store/customers/detail`. */
export class CustomerDetailKeys extends CustomersKeys {
  static override readonly place = CustomersKeys.place.child('detail', async (app: RootPresenter) => {
    const { CustomerDetailPresenter } = await import('./customer-detail.presenter');
    return new CustomerDetailPresenter(app);
  });

  /** Customer: positive id, or `undefined`. */
  get customer(): number | undefined {
    return readId(this._intent.getParameterAsString(P.customer));
  }

  set customer(value: number | undefined) {
    this._intent.setParameter(P.customer, value);
  }

  /** Tab: closed choice; the default (`data`) stays out of the address. */
  get tab(): CustomerTab {
    return readChoice(this._intent.getParameterAsString(P.tab), CUSTOMER_TABS) ?? CUSTOMER_TABS[0];
  }

  set tab(value: CustomerTab) {
    this._intent.setParameter(P.tab, value !== CUSTOMER_TABS[0] ? value : undefined);
  }

  /** The list row (attribute), when coming from a click on it. */
  get row(): CustomerRow | undefined {
    return this._intent.attributes.get(A.row) as CustomerRow | undefined;
  }

  set row(value: CustomerRow | undefined) {
    this._intent.attributes.set(A.row, value);
  }

  /** The customer record (attribute), read by the inner places. */
  get detail(): CustomerDetailPresenter | undefined {
    return this._intent.attributes.get(A.detail) as CustomerDetailPresenter | undefined;
  }

  set detail(value: CustomerDetailPresenter | undefined) {
    this._intent.attributes.set(A.detail, value);
  }
}
