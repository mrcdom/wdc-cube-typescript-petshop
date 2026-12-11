/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { Show, type Element } from 'solid-js';
import type { ViewProps } from 'wdc-cube-solid';
import { ForgotPasswordScope } from 'petshop-frontend-presentation/account';
import { t } from 'petshop-frontend-presentation/i18n';
import { Button, TextField } from '../../../components/ui';
import { Door } from './door';

/** Recover the password. */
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
