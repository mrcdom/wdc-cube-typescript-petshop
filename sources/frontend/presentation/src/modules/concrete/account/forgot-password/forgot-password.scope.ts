/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Scope da recuperação de senha.
 */
import { Observable, observe, Scope } from 'wdc-cube';

/** Recuperar a senha (simulado). */
@Observable
export class ForgotPasswordScope extends Scope {
  @observe() login = '';
  @observe() busy = false;
  /** Mantido: o aviso de envio sobrevive a um flip que falhe. */
  @observe({ kept: true }) message?: string;

  onSyncLogin = Scope.SYNC_ACTION_STRING;
  onSend = Scope.ASYNC_ACTION;
  onBack = Scope.ASYNC_ACTION;

  /** Pode pedir. */
  get canSend(): boolean {
    return !this.busy && this.login.trim() !== '';
  }
}
