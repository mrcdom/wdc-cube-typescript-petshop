/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Keys de `/account/forgot-password` (recuperar a senha).
 */
import { readText } from '../../../../domain/index';
import type { RootPresenter } from '../../../root.presenter';
import { AccountKeys } from '../account.key';

/** Prefixo dos nomes deste arquivo — único no aplicativo. */
const PREFIX = 'rs';

/** Parâmetros: vão para o endereço. Código local único NESTE arquivo. */
const P = {
  /** Login digitado (vem do login). */
  login: `${PREFIX}a`,
} as const;

/** Keys de `/account/forgot-password`. */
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
