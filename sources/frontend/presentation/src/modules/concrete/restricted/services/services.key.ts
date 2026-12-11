/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Keys de `/store/services` (Serviços): o place e os nomes que ele lê e escreve.
 */
import { readChoice } from '../../../../domain/index';
import type { RootPresenter } from '../../../root.presenter';
import { RestrictedKeys } from '../restricted.key';
import type { ServicesPresenter } from './services.presenter';
import { SERVICE_CATEGORY_IDS, type ServiceCategoryId } from './services-table';

/** Prefixo dos nomes deste arquivo — único no aplicativo. */
const PREFIX = 'sv';

/** Parâmetros: vão para o endereço. Código local único NESTE arquivo. */
const P = {
  /** Categoria. */
  category: `${PREFIX}a`,
} as const;

/** Atributos: não vão para o endereço. */
const A = {
  /** A tela de serviços: o diálogo de serviço novo a avisa depois de incluir (`refresh`). */
  screen: `${PREFIX}b`,
} as const;

/** Keys de `/store/services`. */
export class ServicesKeys extends RestrictedKeys {
  static override readonly place = RestrictedKeys.place.child('services', async (app: RootPresenter) => {
    const { ServicesPresenter } = await import('./services.presenter');
    return new ServicesPresenter(app);
  });

  /** Categoria: escolha fechada ({@link SERVICE_CATEGORY_IDS}); sem ela, todas. */
  get category(): ServiceCategoryId | undefined {
    return readChoice(this._intent.getParameterAsString(P.category), SERVICE_CATEGORY_IDS);
  }

  set category(value: ServiceCategoryId | undefined) {
    this._intent.setParameter(P.category, value);
  }

  /** A tela de serviços (atributo), lida pelo diálogo de dentro. */
  get screen(): ServicesPresenter | undefined {
    return this._intent.attributes.get(A.screen) as ServicesPresenter | undefined;
  }

  set screen(value: ServicesPresenter | undefined) {
    this._intent.attributes.set(A.screen, value);
  }
}
