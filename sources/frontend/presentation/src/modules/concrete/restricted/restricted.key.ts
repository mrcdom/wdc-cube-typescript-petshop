/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Keys of `/store`: the restricted area (session guard and the store's shell).
 */
import { readId, readStep } from '../../../domain/index';
import type { RootPresenter } from '../../root.presenter';
import { RootKeys } from '../../root.key';
import type { RestrictedPresenter } from './restricted.presenter';
import { TOUR_PAGE_COUNT } from './tour/tour.scope';

/** Prefix of this file's names — unique in the application. */
const PREFIX = 'lj';

/** Parameters: go to the address. Local code unique in THIS file. */
const P = {
  /** Unit being worked in (validated against the session's units by the presenter). */
  unit: `${PREFIX}a`,
  /** Page of the open tour (shell dialog, over any screen); absent = closed. */
  tour: `${PREFIX}c`,
} as const;

/** Attributes: do not go to the address. */
const A = {
  /** The shell (guard): the inner screens find it through here for `allowEntry`. */
  owner: `${PREFIX}b`,
} as const;

/** Keys of `/store`. */
export class RestrictedKeys extends RootKeys {
  static override readonly place = RootKeys.place.child('store', async (app: RootPresenter) => {
    const { RestrictedPresenter } = await import('./restricted.presenter');
    return new RestrictedPresenter(app);
  });

  /** Unit: positive id, or `undefined` (the user's default stays out of the address). */
  get unit(): number | undefined {
    return readId(this._intent.getParameterAsString(P.unit));
  }

  set unit(value: number | undefined) {
    this._intent.setParameter(P.unit, value);
  }

  /** Page of the open tour (from 1 to the maximum), or `undefined` with the tour closed. */
  get tour(): number | undefined {
    const raw = this._intent.getParameterAsString(P.tour);
    return raw === undefined ? undefined : readStep(raw, TOUR_PAGE_COUNT);
  }

  set tour(value: number | undefined) {
    this._intent.setParameter(P.tour, value);
  }

  /** The shell, owner of the session in the area. */
  get owner(): RestrictedPresenter | undefined {
    return this._intent.attributes.get(A.owner) as RestrictedPresenter | undefined;
  }

  set owner(value: RestrictedPresenter | undefined) {
    this._intent.attributes.set(A.owner, value);
  }
}
