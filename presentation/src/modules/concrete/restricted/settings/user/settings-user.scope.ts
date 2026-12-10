/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Scope de `/loja/configuracoes/usuario` (Usuário): cadastro, perfil, unidades e senha.
 */
import { Observable, observe, Scope } from 'wdc-cube';
import { t } from '../../../../../i18n/i18n';

/** Uma unidade marcável. */
export interface UnitCheck {
  id: number;
  label: string;
  checked: boolean;
}

/** Diálogo usuário (`/loja/configuracoes/usuario`). */
@Observable
export class SettingsUserScope extends Scope {
  /** Título da janela. */
  @observe() title = t('settings.user.titleNew');
  /** Usuário (do endereço; vazio: novo). */
  @observe() user?: number;
  /** O próprio usuário da sessão (não troca o perfil nem se exclui). */
  @observe() isSelf = false;
  @observe() loading = false;
  @observe() name = '';
  @observe() login = '';
  @observe() profileOptions: readonly string[] = [];
  @observe() profileIndex = 1;
  @observe() units: UnitCheck[] = [];
  /** Senha nova (vazia: não troca). */
  @observe() password = '';
  @observe() saving = false;
  @observe() confirmingDelete = false;
  /** Aviso; mantido numa falha de navegação (regra 18). */
  @observe({ kept: true }) message = '';

  onSave = Scope.ASYNC_ACTION;
  onAskDelete = Scope.ASYNC_ACTION;
  onCancelDelete = Scope.ASYNC_ACTION;
  onDelete = Scope.ASYNC_ACTION;
  /** Fecha o diálogo (volta às Configurações). */
  onClose = Scope.ASYNC_ACTION;
  onSyncName: (value: string) => void = () => {};
  onSyncLogin: (value: string) => void = () => {};
  onSyncProfile: (index: number) => void = () => {};
  onSyncUnit: (id: number, checked: boolean) => void = () => {};
  onSyncPassword: (value: string) => void = () => {};

  get isNew(): boolean {
    return this.user === undefined;
  }

  /** Dica da senha. */
  get passwordHint(): string {
    return t(this.isNew ? 'settings.user.passwordNew' : 'settings.user.passwordKeep');
  }
}
