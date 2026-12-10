/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * A porta da loja: entrar e recuperar a senha. Um cartão central sobre o fundo da marca.
 */
import type { ViewFactory } from 'wdc-cube-solid';
import { ForgotPasswordScope, SignInScope } from 'petshop-frontend-presentation/account';
import { SignInView } from './v-account/v-sign-in';
import { ForgotPasswordView } from './v-account/v-forgot-password';
import './account.css';

export { SignInView } from './v-account/v-sign-in';
export { ForgotPasswordView } from './v-account/v-forgot-password';

/** Registra as views da conta. */
export function registerViews(rv: typeof ViewFactory.register): void {
  rv(SignInScope, SignInView);
  rv(ForgotPasswordScope, ForgotPasswordView);
}
