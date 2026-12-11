/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Keys of `/account/forgot-password` (password recovery).
 */
import { readText } from '../../../../domain/index';
import type { RootPresenter } from '../../../root.presenter';
import { AccountKeys } from '../account.key';

/** Prefix of this file's names — unique in the application. */
const PREFIX = 'rs';

/** Parameters: go to the address. Local code unique in THIS file. */
const P = {
  /** Typed login (comes from sign-in). */
  login: `${PREFIX}a`,
} as const;

/** Keys of `/account/forgot-password`. */
export class ForgotPasswordKeys extends AccountKeys {
  static override readonly place = AccountKeys.place.child('forgot-password', async (app: RootPresenter) => {
    const { ForgotPasswordPresenter } = await import('./forgot-password.presenter');
    return new ForgotPasswordPresenter(app);
  });

  /** Login: trimmed, up to 40 characters. */
  get login(): string | undefined {
    return readText(this._intent.getParameterAsString(P.login), 40);
  }

  set login(value: string | undefined) {
    this._intent.setParameter(P.login, value);
  }
}
