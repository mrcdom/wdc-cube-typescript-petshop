/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { Show, type Element } from 'solid-js';
import type { ViewProps } from 'wdc-cube-solid';
import { SignInScope } from 'petshop-frontend-presentation/account';
import { t } from 'petshop-frontend-presentation/i18n';
import { Button, TextField } from '../../../components/ui';
import { Door } from './door';

/** Sign in. */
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
        <TextField
          label={t('account.password')}
          type="password"
          value={props.scope.password}
          onInput={props.scope.onSyncPassword}
          autocomplete="current-password"
        />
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
      {/* text from the presentation, with the password in bold */}
      <p class="door-hint" innerHTML={props.scope.demoHint} />
    </Door>
  );
}
