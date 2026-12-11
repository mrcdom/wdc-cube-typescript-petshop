/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The store's door: sign in and recover the password. A centered card over the brand background.
 */
import type { ViewFactory } from 'wdc-cube-solid';
import { ForgotPasswordScope, SignInScope } from 'petshop-frontend-presentation/account';
import { SignInView } from './v-account/v-sign-in';
import { ForgotPasswordView } from './v-account/v-forgot-password';
import './account.css';

export { SignInView } from './v-account/v-sign-in';
export { ForgotPasswordView } from './v-account/v-forgot-password';

/** Registers the account views. */
export function registerViews(rv: typeof ViewFactory.register): void {
  rv(SignInScope, SignInView);
  rv(ForgotPasswordScope, ForgotPasswordView);
}
