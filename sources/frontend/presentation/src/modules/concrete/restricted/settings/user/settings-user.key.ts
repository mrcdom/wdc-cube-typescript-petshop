/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Keys of `/store/settings/user` (Usuário): the place and the names it reads and writes.
 */
import { readId } from '../../../../../domain/index';
import type { RootPresenter } from '../../../../root.presenter';
import { SettingsKeys } from '../settings.key';

/** Prefix of this file's names — unique in the application. */
const PREFIX = 'us';

/** Parameters: go to the address. Local code unique in THIS file. */
const P = {
  /** Usuário. */
  user: `${PREFIX}a`,
} as const;

/** Keys of `/store/settings/user`. */
export class SettingsUserKeys extends SettingsKeys {
  static override readonly place = SettingsKeys.place.child('user', async (app: RootPresenter) => {
    const { SettingsUserPresenter } = await import('./settings-user.presenter');
    return new SettingsUserPresenter(app);
  });

  /** Usuário: id positivo, ou `undefined`. */
  get user(): number | undefined {
    return readId(this._intent.getParameterAsString(P.user));
  }

  set user(value: number | undefined) {
    this._intent.setParameter(P.user, value);
  }
}
