/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Scope of sign-in.
 */
import { Observable, observe, Scope } from 'wdc-cube';
import { t } from '../../../../i18n/i18n';
import { DEMO_PASSWORD, DEMO_USERS, profileLabel } from '../../../../domain/index';

/** Sign-in. */
@Observable
export class SignInScope extends Scope {
  @observe() login = '';
  @observe() password = '';
  /** Signing in (the button waits). */
  @observe() busy = false;
  /** Kept: explains a failure, and a failed flip does not take it along (rule 18). */
  @observe({ kept: true }) error?: string;
  /** Destination after signing in (from the address). */
  @observe() next?: string;

  /** Mirror of the typing (no guard, no history). */
  onSyncLogin = Scope.SYNC_ACTION_STRING;
  onSyncPassword = Scope.SYNC_ACTION_STRING;
  onSignIn = Scope.ASYNC_ACTION;
  onForgot = Scope.ASYNC_ACTION;

  /** Can try to sign in. */
  get canSubmit(): boolean {
    return !this.busy && this.login.trim() !== '' && this.password !== '';
  }

  /** The demo hint: the password and one user of each profile. */
  get demoHint(): string {
    const users = DEMO_USERS.map((user) => `${user.login} (${profileLabel(user.profile).toLowerCase()})`).join(', ');
    return t('account.demoHint', { password: DEMO_PASSWORD, users });
  }
}
