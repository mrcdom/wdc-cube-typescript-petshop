/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Keys of `/store/breeds` (Breeds): the place and the names it reads and writes.
 */
import { readId } from '../../../../domain/index';
import type { RootPresenter } from '../../../root.presenter';
import { RestrictedKeys } from '../restricted.key';

/** Prefix of this file's names — unique in the application. */
const PREFIX = 'rc';

/** Parameters: go to the address. Local code unique in THIS file. */
const P = {
  /** Focused breed. */
  breed: `${PREFIX}a`,
} as const;

/** Keys of `/store/breeds`. */
export class BreedsKeys extends RestrictedKeys {
  static override readonly place = RestrictedKeys.place.child('breeds', async (app: RootPresenter) => {
    const { BreedsPresenter } = await import('./breeds.presenter');
    return new BreedsPresenter(app);
  });

  /** Focused breed: positive id, or `undefined`. */
  get breed(): number | undefined {
    return readId(this._intent.getParameterAsString(P.breed));
  }

  set breed(value: number | undefined) {
    this._intent.setParameter(P.breed, value);
  }
}
