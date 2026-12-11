/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Scope do login.
 */
import { Observable, observe, Scope } from 'wdc-cube';
import { t } from '../../../../i18n/i18n';
import { DEMO_PASSWORD, DEMO_USERS, profileLabel } from '../../../../domain/index';

/** O login. */
@Observable
export class SignInScope extends Scope {
  @observe() login = '';
  @observe() password = '';
  /** Entrando (o botão espera). */
  @observe() busy = false;
  /** Mantido: explica uma falha, e um flip que falha não o leva junto (regra 18). */
  @observe({ kept: true }) error?: string;
  /** Destino depois de entrar (do endereço). */
  @observe() next?: string;

  /** Espelho da digitação (sem guarda, sem histórico). */
  onSyncLogin = Scope.SYNC_ACTION_STRING;
  onSyncPassword = Scope.SYNC_ACTION_STRING;
  onSignIn = Scope.ASYNC_ACTION;
  onForgot = Scope.ASYNC_ACTION;

  /** Pode tentar entrar. */
  get canSubmit(): boolean {
    return !this.busy && this.login.trim() !== '' && this.password !== '';
  }

  /** A dica da demonstração: a senha e um usuário de cada perfil. */
  get demoHint(): string {
    const users = DEMO_USERS.map((user) => `${user.login} (${profileLabel(user.profile).toLowerCase()})`).join(', ');
    return t('account.demoHint', { password: DEMO_PASSWORD, users });
  }
}
