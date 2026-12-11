/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Keys de `/account/sign-in` (login).
 */
import type { FlipIntent } from 'wdc-cube';
import { readNext } from '../../../../domain/index';
import type { RootPresenter } from '../../../root.presenter';
import { AccountKeys } from '../account.key';

/** Prefixo dos nomes deste arquivo — único no aplicativo. */
const PREFIX = 'en';

/** Parâmetros: vão para o endereço. Código local único NESTE arquivo. */
const P = {
  /** Para onde ir depois de entrar: a intenção recusada pela guarda. */
  next: `${PREFIX}a`,
} as const;

/** Keys de `/account/sign-in`. */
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
