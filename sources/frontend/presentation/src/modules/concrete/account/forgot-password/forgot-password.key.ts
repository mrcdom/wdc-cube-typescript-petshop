/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Keys de `/account/forgot-password` (recuperar a senha).
 */
import { readText } from '../../../../domain/index';
import type { RootPresenter } from '../../../root.presenter';
import { AccountKeys } from '../account.key';

/** Prefix of this file's names — unique in the application. */
const PREFIX = 'rs';

/** Parameters: go to the address. Local code unique in THIS file. */
const P = {
  /** Login digitado (vem do login). */
  login: `${PREFIX}a`,
} as const;

/** Keys of `/account/forgot-password`. */
export class ForgotPasswordKeys extends AccountKeys {
  static override readonly place = AccountKeys.place.child('forgot-password', async (app: RootPresenter) => {
    const { ForgotPasswordPresenter } = await import('./forgot-password.presenter');
    return new ForgotPasswordPresenter(app);
  });

  /** Login: aparado, até 40 caracteres. */
  get login(): string | undefined {
    return readText(this._intent.getParameterAsString(P.login), 40);
  }

  set login(value: string | undefined) {
    this._intent.setParameter(P.login, value);
  }
}
