/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Keys de `/store/customers/detail` (Ficha do tutor): o place e os nomes que ele lê e escreve.
 */
import { readChoice, readId } from '../../../../../domain/index';
import type { RootPresenter } from '../../../../root.presenter';
import { CustomersKeys } from '../customers.key';
import type { CustomerDetailPresenter } from './customer-detail.presenter';
import type { CustomerRow } from 'petshop-shared-api';

/** Prefixo dos nomes deste arquivo — único no aplicativo. */
const PREFIX = 'cf';

/** Parâmetros: vão para o endereço. Código local único NESTE arquivo. */
const P = {
  /** Tutor. */
  customer: `${PREFIX}a`,
  /** Aba. */
  tab: `${PREFIX}b`,
} as const;

/** Atributos: não vão para o endereço. */
const A = {
  /** A linha clicada na lista (dado em mãos: a ficha mostra o cabeçalho antes da resposta). */
  row: `${PREFIX}c`,
  /** A ficha, para os places de dentro (a ficha do pet avisa quando salva um pet). */
  detail: `${PREFIX}d`,
} as const;

/** Abas da ficha do tutor, na ordem da barra (a primeira é a padrão). */
export const CUSTOMER_TABS = ['data', 'pets', 'history'] as const;

/** Aba da ficha do tutor. */
export type CustomerTab = (typeof CUSTOMER_TABS)[number];

/** Keys de `/store/customers/detail`. */
export class CustomerDetailKeys extends CustomersKeys {
  static override readonly place = CustomersKeys.place.child('detail', async (app: RootPresenter) => {
    const { CustomerDetailPresenter } = await import('./customer-detail.presenter');
    return new CustomerDetailPresenter(app);
  });

  /** Tutor: id positivo, ou `undefined`. */
  get customer(): number | undefined {
    return readId(this._intent.getParameterAsString(P.customer));
  }

  set customer(value: number | undefined) {
    this._intent.setParameter(P.customer, value);
  }

  /** Aba: escolha fechada; a padrão (`data`) fica fora do endereço. */
  get tab(): CustomerTab {
    return readChoice(this._intent.getParameterAsString(P.tab), CUSTOMER_TABS) ?? CUSTOMER_TABS[0];
  }

  set tab(value: CustomerTab) {
    this._intent.setParameter(P.tab, value !== CUSTOMER_TABS[0] ? value : undefined);
  }

  /** A linha da lista (atributo), quando se veio de um clique nela. */
  get row(): CustomerRow | undefined {
    return this._intent.attributes.get(A.row) as CustomerRow | undefined;
  }

  set row(value: CustomerRow | undefined) {
    this._intent.attributes.set(A.row, value);
  }

  /** A ficha do tutor (atributo), lida pelos places de dentro. */
  get detail(): CustomerDetailPresenter | undefined {
    return this._intent.attributes.get(A.detail) as CustomerDetailPresenter | undefined;
  }

  set detail(value: CustomerDetailPresenter | undefined) {
    this._intent.attributes.set(A.detail, value);
  }
}
