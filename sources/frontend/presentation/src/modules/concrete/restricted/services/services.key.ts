/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Keys of `/store/services` (Serviços): the place and the names it reads and writes.
 */
import { readChoice } from '../../../../domain/index';
import type { RootPresenter } from '../../../root.presenter';
import { RestrictedKeys } from '../restricted.key';
import type { ServicesPresenter } from './services.presenter';
import { SERVICE_CATEGORY_IDS, type ServiceCategoryId } from './services-table';

/** Prefix of this file's names — unique in the application. */
const PREFIX = 'sv';

/** Parameters: go to the address. Local code unique in THIS file. */
const P = {
  /** Category. */
  category: `${PREFIX}a`,
} as const;

/** Attributes: do not go to the address. */
const A = {
  /** A tela de serviços: o diálogo de serviço novo a avisa depois de incluir (`refresh`). */
  screen: `${PREFIX}b`,
} as const;

/** Keys of `/store/services`. */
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
