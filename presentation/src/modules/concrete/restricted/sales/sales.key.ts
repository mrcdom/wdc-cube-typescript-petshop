/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Keys de `/loja/vendas` (Vendas): o place e os nomes que ele lê e escreve.
 */
import {
  PAYMENT_METHODS,
  readChoice,
  readId,
  readPage,
  readSort,
  writeSort,
  type PaymentMethod,
  type SortTerm,
} from '../../../../domain/index';
import type { RootPresenter } from '../../../root.presenter';
import { RestrictedKeys } from '../restricted.key';
import { SALES_SORTABLE } from './sales-table';
import type { SalesPresenter } from './sales.presenter';
import { DEFAULT_SALE_PERIOD, SALE_PERIODS, type SalePeriod } from './sales.vocab';

/** Prefixo dos nomes deste arquivo — único no aplicativo. */
const PREFIX = 'vd';

/** Parâmetros: vão para o endereço. Código local único NESTE arquivo. */
const P = {
  /** Período. */
  period: `${PREFIX}a`,
  /** Vendedor. */
  seller: `${PREFIX}b`,
  /** Forma. */
  method: `${PREFIX}c`,
  /** Página. */
  page: `${PREFIX}d`,
  /** Ordem. */
  sort: `${PREFIX}e`,
} as const;

/** Atributos: não vão para o endereço. */
const A = {
  /** A tela de vendas: o detalhe a avisa depois de mudar uma venda (`refresh`). */
  screen: `${PREFIX}f`,
} as const;

/** Keys de `/loja/vendas`. */
export class SalesKeys extends RestrictedKeys {
  static override readonly place = RestrictedKeys.place.child('vendas', async (app: RootPresenter) => {
    const { SalesPresenter } = await import('./sales.presenter');
    return new SalesPresenter(app);
  });

  /** Período: escolha fechada; o padrão fica fora do endereço. */
  get period(): SalePeriod {
    return readChoice(this._intent.getParameterAsString(P.period), SALE_PERIODS) ?? DEFAULT_SALE_PERIOD;
  }

  set period(value: SalePeriod) {
    this._intent.setParameter(P.period, value === DEFAULT_SALE_PERIOD ? undefined : value);
  }

  /** Vendedor: id positivo, ou `undefined`. */
  get seller(): number | undefined {
    return readId(this._intent.getParameterAsString(P.seller));
  }

  set seller(value: number | undefined) {
    this._intent.setParameter(P.seller, value);
  }

  /** Forma: escolha fechada (vocabulário do domínio). */
  get method(): PaymentMethod | undefined {
    return readChoice(this._intent.getParameterAsString(P.method), PAYMENT_METHODS);
  }

  set method(value: PaymentMethod | undefined) {
    this._intent.setParameter(P.method, value);
  }

  /** Página: a partir de 1, com teto; o padrão (1) fica fora do endereço. */
  get page(): number {
    return readPage(this._intent.getParameterAsString(P.page));
  }

  set page(value: number) {
    this._intent.setParameter(P.page, value > 1 ? value : undefined);
  }

  /** Ordem: `campo:asc,campo:desc`, só com as colunas que a lista ordena; vazia = a padrão. */
  get sort(): SortTerm[] {
    return readSort(this._intent.getParameterAsString(P.sort), SALES_SORTABLE);
  }

  set sort(value: SortTerm[]) {
    this._intent.setParameter(P.sort, writeSort(value));
  }

  /** A tela de vendas (presente enquanto ela está no caminho). */
  get salesScreen(): SalesPresenter | undefined {
    return this._intent.attributes.get(A.screen) as SalesPresenter | undefined;
  }

  set salesScreen(value: SalesPresenter | undefined) {
    this._intent.attributes.set(A.screen, value);
  }
}
