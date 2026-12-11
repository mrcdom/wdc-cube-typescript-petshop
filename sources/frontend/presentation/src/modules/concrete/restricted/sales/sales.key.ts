/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Keys of `/store/sales` (Sales): the place and the names it reads and writes.
 */
import { PAYMENT_METHODS, readChoice, readId, readPage, readSort, writeSort, type PaymentMethod, type SortTerm } from '../../../../domain/index';
import type { RootPresenter } from '../../../root.presenter';
import { RestrictedKeys } from '../restricted.key';
import { SALES_SORTABLE } from './sales-table';
import type { SalesPresenter } from './sales.presenter';
import { DEFAULT_SALE_PERIOD, SALE_PERIODS, type SalePeriod } from './sales.vocab';

/** Prefix of this file's names — unique in the application. */
const PREFIX = 'vd';

/** Parameters: go to the address. Local code unique in THIS file. */
const P = {
  /** Period. */
  period: `${PREFIX}a`,
  /** Vendedor. */
  seller: `${PREFIX}b`,
  /** Forma. */
  method: `${PREFIX}c`,
  /** Page. */
  page: `${PREFIX}d`,
  /** Order. */
  sort: `${PREFIX}e`,
} as const;

/** Attributes: do not go to the address. */
const A = {
  /** The sales screen: the detail notifies it after changing a sale (`refresh`). */
  screen: `${PREFIX}f`,
} as const;

/** Keys of `/store/sales`. */
export class SalesKeys extends RestrictedKeys {
  static override readonly place = RestrictedKeys.place.child('sales', async (app: RootPresenter) => {
    const { SalesPresenter } = await import('./sales.presenter');
    return new SalesPresenter(app);
  });

  /** Period: closed choice; the default stays out of the address. */
  get period(): SalePeriod {
    return readChoice(this._intent.getParameterAsString(P.period), SALE_PERIODS) ?? DEFAULT_SALE_PERIOD;
  }

  set period(value: SalePeriod) {
    this._intent.setParameter(P.period, value === DEFAULT_SALE_PERIOD ? undefined : value);
  }

  /** Seller: positive id, or `undefined`. */
  get seller(): number | undefined {
    return readId(this._intent.getParameterAsString(P.seller));
  }

  set seller(value: number | undefined) {
    this._intent.setParameter(P.seller, value);
  }

  /** Method: closed choice (domain vocabulary). */
  get method(): PaymentMethod | undefined {
    return readChoice(this._intent.getParameterAsString(P.method), PAYMENT_METHODS);
  }

  set method(value: PaymentMethod | undefined) {
    this._intent.setParameter(P.method, value);
  }

  /** Page: from 1, with a ceiling; the default (1) stays out of the address. */
  get page(): number {
    return readPage(this._intent.getParameterAsString(P.page));
  }

  set page(value: number) {
    this._intent.setParameter(P.page, value > 1 ? value : undefined);
  }

  /** Order: `field:asc,field:desc`, only with the columns the list sorts; empty = the default. */
  get sort(): SortTerm[] {
    return readSort(this._intent.getParameterAsString(P.sort), SALES_SORTABLE);
  }

  set sort(value: SortTerm[]) {
    this._intent.setParameter(P.sort, writeSort(value));
  }

  /** The sales screen (present while it is on the path). */
  get salesScreen(): SalesPresenter | undefined {
    return this._intent.attributes.get(A.screen) as SalesPresenter | undefined;
  }

  set salesScreen(value: SalesPresenter | undefined) {
    this._intent.attributes.set(A.screen, value);
  }
}
