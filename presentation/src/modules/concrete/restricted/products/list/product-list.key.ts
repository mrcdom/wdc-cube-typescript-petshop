/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Keys de `/loja/produtos/lista` (Produtos): o place e os nomes que ele lê e escreve. Os filtros são
 * do conceito (herdados); a lista só oferece a si mesma aos diálogos de cima.
 */
import type { RootPresenter } from '../../../../root.presenter';
import { ProductsKeys } from '../products.key';
import type { ProductListPresenter } from './product-list.presenter';

/** Prefixo dos nomes deste arquivo — único no aplicativo. */
const PREFIX = 'pa';

/** Atributos: não vão para o endereço. */
const A = {
  /** A lista: o diálogo de importação a avisa quando muda o catálogo (`refresh`). */
  list: `${PREFIX}a`,
} as const;

/** Keys de `/loja/produtos/lista`. */
export class ProductListKeys extends ProductsKeys {
  static override readonly place = ProductsKeys.place.child('lista', async (app: RootPresenter) => {
    const { ProductListPresenter } = await import('./product-list.presenter');
    return new ProductListPresenter(app);
  });

  /** A lista (atributo), lida pelos diálogos de dentro. */
  get list(): ProductListPresenter | undefined {
    return this._intent.attributes.get(A.list) as ProductListPresenter | undefined;
  }

  set list(value: ProductListPresenter | undefined) {
    this._intent.attributes.set(A.list, value);
  }
}
