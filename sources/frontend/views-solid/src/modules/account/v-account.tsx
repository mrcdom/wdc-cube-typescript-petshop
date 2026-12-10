/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * A porta da loja: entrar e recuperar a senha. Um cartão central sobre o fundo da marca.
 */
import { Show, type Element } from 'solid-js';
import type { ViewFactory, ViewProps } from 'wdc-cube-solid';
import { ForgotPasswordScope, SignInScope } from 'petshop-frontend-presentation/account';
import { t } from 'petshop-frontend-presentation/i18n';
import { Button, Icon, TextField } from '../../components/ui';
import './account.css';

/** Moldura comum: o fundo e a marca. */
function Door(props: { subtitle: string; children?: Element }): Element {
  return (
    <main class="door">
      <div class="door-card">
        <div class="door-brand">
          <span class="door-mark">
            <Icon name="paw" size={26} />
          </span>
          <div>
            <div class="door-name">{t('common.brand')}</div>
            <div class="door-subtitle">{props.subtitle}</div>
          </div>
        </div>
        {props.children}
      </div>
    </main>
  );
}

/** Entrar. */
export function SignInView(props: ViewProps<SignInScope>): Element {
  const submit = () => {
    if (props.scope.canSubmit) void props.scope.onSignIn();
  };
  return (
    <Door subtitle={t('account.signInSubtitle')}>
      <form
        class="stack"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <TextField label={t('account.user')} value={props.scope.login} onInput={props.scope.onSyncLogin} autocomplete="username" autofocus />
        <TextField label={t('account.password')} type="password" value={props.scope.password} onInput={props.scope.onSyncPassword} autocomplete="current-password" />
        <Show when={props.scope.error}>
          <p class="door-error" role="alert">
            {props.scope.error}
          </p>
        </Show>
        <Button type="submit" variant="primary" disabled={!props.scope.canSubmit}>
          {props.scope.busy ? t('account.signingIn') : t('account.signIn')}
        </Button>
        <button type="button" class="link-btn" onClick={() => void props.scope.onForgot()}>
          {t('account.forgot')}
        </button>
      </form>
      {/* texto da apresentação, com negrito na senha */}
      <p class="door-hint" innerHTML={props.scope.demoHint} />
    </Door>
  );
}

/** Recuperar a senha. */
export function ForgotPasswordView(props: ViewProps<ForgotPasswordScope>): Element {
  const send = () => {
    if (props.scope.canSend) void props.scope.onSend();
  };
  return (
    <Door subtitle={t('account.forgotSubtitle')}>
      <form
        class="stack"
        onSubmit={(event) => {
          event.preventDefault();
          send();
        }}
      >
        <TextField label={t('account.user')} value={props.scope.login} onInput={props.scope.onSyncLogin} autocomplete="username" autofocus />
        <Show when={props.scope.message}>
          <p class="door-message" role="status">
            {props.scope.message}
          </p>
        </Show>
        <Button type="submit" variant="primary" disabled={!props.scope.canSend}>
          {props.scope.busy ? t('account.sending') : t('account.send')}
        </Button>
        <button type="button" class="link-btn" onClick={() => void props.scope.onBack()}>
          {t('account.back')}
        </button>
      </form>
    </Door>
  );
}

/** Registra as views da conta. */
export function registerViews(rv: typeof ViewFactory.register): void {
  rv(SignInScope, SignInView);
  rv(ForgotPasswordScope, ForgotPasswordView);
}
