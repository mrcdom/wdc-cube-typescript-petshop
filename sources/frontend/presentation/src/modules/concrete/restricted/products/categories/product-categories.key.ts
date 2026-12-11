/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Keys de `/store/products/categories` (Categorias de produtos): o place e os nomes que ele lê e escreve.
 */
import { readId } from '../../../../../domain/index';
import type { RootPresenter } from '../../../../root.presenter';
import { ProductsKeys } from '../products.key';

/** Prefixo dos nomes deste arquivo — único no aplicativo. */
const PREFIX = 'pc';

/** Parâmetros: vão para o endereço. Código local único NESTE arquivo. */
const P = {
  /** Categoria em foco. */
  focus: `${PREFIX}a`,
} as const;

/** Keys de `/store/products/categories`. */
export class ProductCategoriesKeys extends ProductsKeys {
  static override readonly place = ProductsKeys.place.child('categories', async (app: RootPresenter) => {
    const { ProductCategoriesPresenter } = await import('./product-categories.presenter');
    return new ProductCategoriesPresenter(app);
  });

  /** Categoria em foco: id positivo, ou `undefined`. */
  get focus(): number | undefined {
    return readId(this._intent.getParameterAsString(P.focus));
  }

  set focus(value: number | undefined) {
    this._intent.setParameter(P.focus, value);
  }
}
