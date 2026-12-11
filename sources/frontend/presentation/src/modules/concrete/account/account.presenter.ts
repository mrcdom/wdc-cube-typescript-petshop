/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Conceito público da conta: fora de `/store`, logo sem guarda (público por construção). Parar nele
 * leva ao login.
 */
import { CubePresenter, untracked, type FlipIntent } from 'wdc-cube';
import type { RootPresenter } from '../../root.presenter';
import { AccountScope } from './account.scope';
import { SignInKeys } from './sign-in/sign-in.key';

/** Conceito da conta. */
export class AccountPresenter extends CubePresenter<RootPresenter, AccountScope> {
  constructor(app: RootPresenter) {
    // outside the journal: see NEW_SCOPE_NOTE in modules/links.ts
    super(
      app,
      untracked(() => new AccountScope()),
    );
  }

  override async applyParameters(intent: FlipIntent, _initialization: boolean, last: boolean): Promise<boolean> {
    if (last) {
      await this.app.flipToIntent(intent.redirect(SignInKeys.place));
      return false;
    }
    return true;
  }
}
