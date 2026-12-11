/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Keys de `/account/sign-in` (login).
 */
import type { FlipIntent } from 'wdc-cube';
import { readNext } from '../../../../domain/index';
import type { RootPresenter } from '../../../root.presenter';
import { AccountKeys } from '../account.key';

/** Prefix of this file's names — unique in the application. */
const PREFIX = 'en';

/** Parameters: go to the address. Local code unique in THIS file. */
const P = {
  /** Para onde ir depois de entrar: a intenção recusada pela guarda. */
  next: `${PREFIX}a`,
} as const;

/** Keys of `/account/sign-in`. */
export class SignInKeys extends AccountKeys {
  static override readonly place = AccountKeys.place.child('sign-in', async (app: RootPresenter) => {
    const { SignInPresenter } = await import('./sign-in.presenter');
    return new SignInPresenter(app);
  });

  /** Destino depois do login: a forma de uma intenção do aplicativo, nunca um endereço de fora. */
  get next(): string | undefined {
    return readNext(this._intent.getParameterAsString(P.next));
  }

  set next(value: string | undefined) {
    this._intent.setParameter(P.next, value);
  }

  /** Leva o destino recusado (a intenção inteira, com os parâmetros dela). */
  withNext(refused: FlipIntent | undefined): this {
    if (refused && refused.place !== SignInKeys.place) this.next = readNext(refused.toString());
    return this;
  }
}
