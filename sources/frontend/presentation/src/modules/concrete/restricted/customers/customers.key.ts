/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Keys de `/store/customers` (Tutores): o place e os nomes que ele lê e escreve.
 */
import { readChoice, readPage, readSort, readText, writeSort, type SortTerm } from '../../../../domain/index';
import { CUSTOMER_SORT_CODES, CUSTOMER_STATUS_CODES, type CustomerStatus } from './customers-table';
import type { RootPresenter } from '../../../root.presenter';
import type { CustomersPresenter } from './customers.presenter';
import { RestrictedKeys } from '../restricted.key';

/** Prefixo dos nomes deste arquivo — único no aplicativo. */
const PREFIX = 'cl';

/** Parâmetros: vão para o endereço. Código local único NESTE arquivo. */
const P = {
  /** Busca. */
  search: `${PREFIX}a`,
  /** Página. */
  page: `${PREFIX}b`,
  /** Ordem. */
  sort: `${PREFIX}c`,
  /** Situação. */
  status: `${PREFIX}d`,
} as const;

/** Atributos: não vão para o endereço. */
const A = {
  /** O conceito, dono dos parâmetros: as telas de dentro o acham por aqui. */
  concept: `${PREFIX}e`,
} as const;

/** Keys de `/store/customers`. */
export class CustomersKeys extends RestrictedKeys {
  static override readonly place = RestrictedKeys.place.child('customers', async (app: RootPresenter) => {
    const { CustomersPresenter } = await import('./customers.presenter');
    return new CustomersPresenter(app);
  });

  /** Busca: aparado, até 80 caracteres. */
  get search(): string | undefined {
    return readText(this._intent.getParameterAsString(P.search));
  }

  set search(value: string | undefined) {
    this._intent.setParameter(P.search, value);
  }

  /** Página: a partir de 1, com teto; o padrão (1) fica fora do endereço. */
  get page(): number {
    return readPage(this._intent.getParameterAsString(P.page));
  }

  set page(value: number) {
    this._intent.setParameter(P.page, value > 1 ? value : undefined);
  }

  /** Ordem: `coluna:asc,coluna:desc`, só com as colunas que a tabela ordena (customers-table). */
  get sort(): SortTerm[] {
    return readSort(this._intent.getParameterAsString(P.sort), CUSTOMER_SORT_CODES);
  }

  set sort(value: SortTerm[]) {
    this._intent.setParameter(P.sort, writeSort(value));
  }

  /** Situação: escolha fechada (ativos, inativos, devedores); sem ela, todos. */
  get status(): CustomerStatus | undefined {
    return readChoice(this._intent.getParameterAsString(P.status), CUSTOMER_STATUS_CODES);
  }

  set status(value: CustomerStatus | undefined) {
    this._intent.setParameter(P.status, value);
  }

  /** O conceito (atributo), lido pelas telas de dentro. */
  get concept(): CustomersPresenter | undefined {
    return this._intent.attributes.get(A.concept) as CustomersPresenter | undefined;
  }

  set concept(value: CustomersPresenter | undefined) {
    this._intent.attributes.set(A.concept, value);
  }
}
