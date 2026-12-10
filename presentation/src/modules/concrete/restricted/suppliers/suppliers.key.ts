/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Keys de `/loja/fornecedores` (Fornecedores): o place e os nomes que ele lê e escreve.
 */
import { readPage, readText } from '../../../../domain/index';
import type { RootPresenter } from '../../../root.presenter';
import type { SuppliersPresenter } from './suppliers.presenter';
import { RestrictedKeys } from '../restricted.key';

/** Prefixo dos nomes deste arquivo — único no aplicativo. */
const PREFIX = 'fo';

/** Parâmetros: vão para o endereço. Código local único NESTE arquivo. */
const P = {
  /** Busca. */
  search: `${PREFIX}a`,
  /** Página. */
  page: `${PREFIX}b`,
} as const;

/** Atributos: não vão para o endereço. */
const A = {
  /** O conceito, dono dos parâmetros: as telas de dentro o acham por aqui. */
  concept: `${PREFIX}c`,
} as const;

/** Keys de `/loja/fornecedores`. */
export class SuppliersKeys extends RestrictedKeys {
  static override readonly place = RestrictedKeys.place.child('fornecedores', async (app: RootPresenter) => {
    const { SuppliersPresenter } = await import('./suppliers.presenter');
    return new SuppliersPresenter(app);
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

  /** O conceito (atributo), lido pelas telas de dentro. */
  get concept(): SuppliersPresenter | undefined {
    return this._intent.attributes.get(A.concept) as SuppliersPresenter | undefined;
  }

  set concept(value: SuppliersPresenter | undefined) {
    this._intent.attributes.set(A.concept, value);
  }
}
