/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Keys of `/store/customers` (Customers): the place and the names it reads and writes.
 */
import { readChoice, readId, readPage, readSort, readText, writeSort, type SortTerm } from '../../../../domain/index';
import { CUSTOMER_SORT_CODES, CUSTOMER_STATUS_CODES, type CustomerStatus } from './customers-table';
import type { RootPresenter } from '../../../root.presenter';
import type { CustomersPresenter } from './customers.presenter';
import { RestrictedKeys } from '../restricted.key';

/** Prefix of this file's names — unique in the application. */
const PREFIX = 'cl';

/** Parameters: go to the address. Local code unique in THIS file. */
const P = {
  /** Search. */
  search: `${PREFIX}a`,
  /** Page. */
  page: `${PREFIX}b`,
  /** Order. */
  sort: `${PREFIX}c`,
  /** Situation. */
  status: `${PREFIX}d`,
  /** The list's unit filter. */
  unit: `${PREFIX}f`,
} as const;

/** Attributes: do not go to the address. */
const A = {
  /** The concept, owner of the parameters: the inner screens find it through here. */
  concept: `${PREFIX}e`,
} as const;

/** Keys of `/store/customers`. */
export class CustomersKeys extends RestrictedKeys {
  static override readonly place = RestrictedKeys.place.child('customers', async (app: RootPresenter) => {
    const { CustomersPresenter } = await import('./customers.presenter');
    return new CustomersPresenter(app);
  });

  /** Search: trimmed, up to 80 characters. */
  get search(): string | undefined {
    return readText(this._intent.getParameterAsString(P.search));
  }

  set search(value: string | undefined) {
    this._intent.setParameter(P.search, value);
  }

  /** Page: from 1, with a ceiling; the default (1) stays out of the address. */
  get page(): number {
    return readPage(this._intent.getParameterAsString(P.page));
  }

  set page(value: number) {
    this._intent.setParameter(P.page, value > 1 ? value : undefined);
  }

  /** Order: `column:asc,column:desc`, only with the columns the table sorts (customers-table). */
  get sort(): SortTerm[] {
    return readSort(this._intent.getParameterAsString(P.sort), CUSTOMER_SORT_CODES);
  }

  set sort(value: SortTerm[]) {
    this._intent.setParameter(P.sort, writeSort(value));
  }

  /** Situation: closed choice (active, inactive, debtors); without it, all. */
  get status(): CustomerStatus | undefined {
    return readChoice(this._intent.getParameterAsString(P.status), CUSTOMER_STATUS_CODES);
  }

  set status(value: CustomerStatus | undefined) {
    this._intent.setParameter(P.status, value);
  }

  /** The list's unit filter (not the shell's unit): a positive id; without it, every unit. */
  get unitFilter(): number | undefined {
    return readId(this._intent.getParameterAsString(P.unit));
  }

  set unitFilter(value: number | undefined) {
    this._intent.setParameter(P.unit, value);
  }

  /** The concept (attribute), read by the inner screens. */
  get concept(): CustomersPresenter | undefined {
    return this._intent.attributes.get(A.concept) as CustomersPresenter | undefined;
  }

  set concept(value: CustomersPresenter | undefined) {
    this._intent.attributes.set(A.concept, value);
  }
}
