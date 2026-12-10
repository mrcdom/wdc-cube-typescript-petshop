/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Recuperar a senha: pede à API (que sempre aceita, na demonstração) e avisa.
 */
import { CubePresenter, untracked, type FlipIntent } from 'wdc-cube';
import { SessionApi } from '../../../../infra/index';
import type { RootPresenter } from '../../../root.presenter';
import { SignInKeys } from '../sign-in/sign-in.key';
import { ForgotPasswordKeys } from './forgot-password.key';
import { ForgotPasswordScope } from './forgot-password.scope';

/** Tela de recuperação de senha. */
export class ForgotPasswordPresenter extends CubePresenter<RootPresenter, ForgotPasswordScope> {

  constructor(app: RootPresenter) {
    // fora do diário: ver NEW_SCOPE_NOTE em modules/links.ts
    super(app, untracked(() => new ForgotPasswordScope()));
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
      await SessionApi.INSTANCE.recover(this.scope.login.trim());
      this.scope.message = `Se ${this.scope.login.trim()} existir, as instruções foram enviadas ao e-mail cadastrado (simulado).`;
    } finally {
      this.scope.busy = false;
    }
    this.updateHistory();
  }

  protected async onBack(): Promise<void> {
    await new SignInKeys(this.app).flip();
  }
}
