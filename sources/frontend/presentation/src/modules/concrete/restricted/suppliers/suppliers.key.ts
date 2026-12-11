/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Keys of `/store/suppliers` (Fornecedores): the place and the names it reads and writes.
 */
import { readPage, readText } from '../../../../domain/index';
import type { RootPresenter } from '../../../root.presenter';
import type { SuppliersPresenter } from './suppliers.presenter';
import { RestrictedKeys } from '../restricted.key';

/** Prefix of this file's names — unique in the application. */
const PREFIX = 'fo';

/** Parameters: go to the address. Local code unique in THIS file. */
const P = {
  /** Search. */
  search: `${PREFIX}a`,
  /** Page. */
  page: `${PREFIX}b`,
} as const;

/** Attributes: do not go to the address. */
const A = {
  /** The concept, owner of the parameters: the inner screens find it through here. */
  concept: `${PREFIX}c`,
} as const;

/** Keys of `/store/suppliers`. */
export class SuppliersKeys extends RestrictedKeys {
  static override readonly place = RestrictedKeys.place.child('suppliers', async (app: RootPresenter) => {
    const { SuppliersPresenter } = await import('./suppliers.presenter');
    return new SuppliersPresenter(app);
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

  /** The concept (attribute), read by the inner screens. */
  get concept(): SuppliersPresenter | undefined {
    return this._intent.attributes.get(A.concept) as SuppliersPresenter | undefined;
  }

  set concept(value: SuppliersPresenter | undefined) {
    this._intent.attributes.set(A.concept, value);
  }
}
