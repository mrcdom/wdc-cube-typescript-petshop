/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Sign-in: opens the session and leads to the destination the guard refused (or to the store's entry).
 */
import { CubePresenter, untracked, type FlipIntent } from 'wdc-cube';
import { RestError, SessionCreate } from 'petshop-shared-api';
import { apiSession } from '../../../../infra/index';
import type { RootPresenter } from '../../../root.presenter';
import { ForgotPasswordKeys } from '../forgot-password/forgot-password.key';
import { SignInKeys } from './sign-in.key';
import { SignInScope } from './sign-in.scope';

/** Sign-in screen. */
export class SignInPresenter extends CubePresenter<RootPresenter, SignInScope> {
  constructor(app: RootPresenter) {
    // outside the journal: see NEW_SCOPE_NOTE in modules/links.ts
    super(
      app,
      untracked(() => new SignInScope()),
    );
  }

  override async applyParameters(intent: FlipIntent, initialization: boolean, _last: boolean): Promise<boolean> {
    const keys = new SignInKeys(this.app, intent);
    if (initialization) {
      this.scope.onSignIn = this.action(this.onSignIn);
      this.scope.onForgot = this.action(this.onForgot);
      // mirrors of the typing: no guard (they create no history) and outside the journal (rule 18)
      this.scope.onSyncLogin = (value) => untracked(() => (this.scope.login = value));
      this.scope.onSyncPassword = (value) => untracked(() => (this.scope.password = value));
    }
    this.scope.next = keys.next;
    keys.parentSlot(this.scope);
    return true;
  }

  override publishParameters(intent: FlipIntent): void {
    new SignInKeys(this.app, intent).next = this.scope.next;
  }

  protected async onSignIn(): Promise<void> {
    if (!this.scope.canSubmit) return;
    this.scope.error = undefined;
    this.scope.busy = true;
    try {
      const { session } = await new SessionCreate({ fields: { login: this.scope.login.trim(), password: this.scope.password } }).run(apiSession());
      this.scope.password = '';
      // the token and the key that seals the addresses from here on
      this.app.openSession(session);
    } catch (caught) {
      if (caught instanceof RestError && caught.status > 0 && caught.status < 500) {
        this.scope.error = caught.message;
        return;
      }
      throw caught;
    } finally {
      this.scope.busy = false;
    }
    await this.app.enter(this.scope.next);
  }

  protected async onForgot(): Promise<void> {
    const keys = new ForgotPasswordKeys(this.app);
    keys.login = this.scope.login.trim() || undefined;
    await keys.flip();
  }
}
