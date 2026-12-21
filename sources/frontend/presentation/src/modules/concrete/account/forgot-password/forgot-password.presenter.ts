/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Password recovery: asks the API (which always accepts, in the demo) and notifies.
 */
import { t } from '../../../../i18n/i18n';
import { CubePresenter, untracked, type FlipIntent } from 'wdc-cube';
import { SessionRecover } from 'petshop-shared-api';
import { apiSession } from '../../../../infra/index';
import type { RootPresenter } from '../../../root.presenter';
import { SignInKeys } from '../sign-in/sign-in.key';
import { ForgotPasswordKeys } from './forgot-password.key';
import { ForgotPasswordScope } from './forgot-password.scope';

/** Password recovery screen. */
export class ForgotPasswordPresenter extends CubePresenter<RootPresenter, ForgotPasswordScope> {
  constructor(app: RootPresenter) {
    // outside the journal: see NEW_SCOPE_NOTE in modules/links.ts
    super(
      app,
      untracked(() => new ForgotPasswordScope()),
    );
  }

  override async applyParameters(intent: FlipIntent, initialization: boolean, _last: boolean): Promise<boolean> {
    const keys = new ForgotPasswordKeys(this.app, intent);
    if (initialization) {
      this.scope.onSend = this.action(this.onSend);
      this.scope.onBack = this.action(this.onBack);
      this.scope.onSyncLogin = (value) => untracked(() => (this.scope.login = value));
    }
    this.scope.login = keys.login ?? '';
    keys.parentSlot(this.scope);
    return true;
  }

  override publishParameters(intent: FlipIntent): void {
    new ForgotPasswordKeys(this.app, intent).login = this.scope.login.trim() || undefined;
  }

  protected async onSend(): Promise<void> {
    if (!this.scope.canSend) return;
    this.scope.busy = true;
    try {
      await new SessionRecover({ fields: { login: this.scope.login.trim() } }).run(apiSession());
      this.scope.message = t('account.sent', { login: this.scope.login.trim() });
    } finally {
      this.scope.busy = false;
    }
    // the login sent enters the address on screen (F5 keeps it): written over the entry, not a step of its own
    this.updateHistory({ replace: true });
  }

  protected async onBack(): Promise<void> {
    await new SignInKeys(this.app).flip();
  }
}
