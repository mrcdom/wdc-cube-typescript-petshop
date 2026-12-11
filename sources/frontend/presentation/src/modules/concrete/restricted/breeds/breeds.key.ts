/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Keys de `/store/breeds` (Raças): o place e os nomes que ele lê e escreve.
 */
import { readId } from '../../../../domain/index';
import type { RootPresenter } from '../../../root.presenter';
import { RestrictedKeys } from '../restricted.key';

/** Prefixo dos nomes deste arquivo — único no aplicativo. */
const PREFIX = 'rc';

/** Parâmetros: vão para o endereço. Código local único NESTE arquivo. */
const P = {
  /** Raça em foco. */
  breed: `${PREFIX}a`,
} as const;

/** Keys de `/store/breeds`. */
export class BreedsKeys extends RestrictedKeys {
  static override readonly place = RestrictedKeys.place.child('breeds', async (app: RootPresenter) => {
    const { BreedsPresenter } = await import('./breeds.presenter');
    return new BreedsPresenter(app);
  });

  /** Raça em foco: id positivo, ou `undefined`. */
  get breed(): number | undefined {
    return readId(this._intent.getParameterAsString(P.breed));
  }

  set breed(value: number | undefined) {
    this._intent.setParameter(P.breed, value);
  }
}
