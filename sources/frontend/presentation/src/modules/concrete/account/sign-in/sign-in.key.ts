/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Keys of `/account/sign-in` (sign-in).
 */
import type { FlipIntent } from 'wdc-cube';
import { readNext } from '../../../../domain/index';
import type { RootPresenter } from '../../../root.presenter';
import { AccountKeys } from '../account.key';

/** Prefix of this file's names — unique in the application. */
const PREFIX = 'en';

/** Parameters: go to the address. Local code unique in THIS file. */
const P = {
  /** Where to go after signing in: the intent refused by the guard. */
  next: `${PREFIX}a`,
} as const;

/** Keys of `/account/sign-in`. */
export class SignInKeys extends AccountKeys {
  static override readonly place = AccountKeys.place.child('sign-in', async (app: RootPresenter) => {
    const { SignInPresenter } = await import('./sign-in.presenter');
    return new SignInPresenter(app);
  });

  /** Destination after sign-in: the shape of an application intent, never an outside address. */
  get next(): string | undefined {
    return readNext(this._intent.getParameterAsString(P.next));
  }

  set next(value: string | undefined) {
    this._intent.setParameter(P.next, value);
  }

  /** Carries the refused destination (the whole intent, with its parameters). */
  withNext(refused: FlipIntent | undefined): this {
    if (refused && refused.place !== SignInKeys.place) this.next = readNext(refused.toString());
    return this;
  }
}
