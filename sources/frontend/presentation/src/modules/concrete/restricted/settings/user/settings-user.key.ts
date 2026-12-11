/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Keys de `/store/settings/user` (Usuário): o place e os nomes que ele lê e escreve.
 */
import { readId } from '../../../../../domain/index';
import type { RootPresenter } from '../../../../root.presenter';
import { SettingsKeys } from '../settings.key';

/** Prefixo dos nomes deste arquivo — único no aplicativo. */
const PREFIX = 'us';

/** Parâmetros: vão para o endereço. Código local único NESTE arquivo. */
const P = {
  /** Usuário. */
  user: `${PREFIX}a`,
} as const;

/** Keys de `/store/settings/user`. */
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
