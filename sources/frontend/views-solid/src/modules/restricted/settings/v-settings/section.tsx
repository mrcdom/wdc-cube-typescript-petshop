/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { Show, type Element } from 'solid-js';
import { t } from 'petshop-frontend-presentation/i18n';
import { type SettingsSectionScope } from 'petshop-frontend-presentation/settings';
import { Button } from '../../../../components/ui';

/** Waiting, failure and notice shared by the sections; the body appears after the first load. */
export function Section(props: { section: SettingsSectionScope; children?: Element }): Element {
  const s = props.section;
  return (
    <div class="stack">
      <Show when={s.error}>
        <p class="form-error" role="alert">
          {s.error}{' '}
          <Button size="sm" onClick={() => void s.onRetry()}>
            {t('components.ui.retry')}
          </Button>
        </p>
      </Show>
      <Show when={s.message}>
        <p class={s.messageIsError ? 'form-error' : 'notice'} role={s.messageIsError ? 'alert' : 'status'}>
          {s.message}
        </p>
      </Show>
      <Show when={s.ready} fallback={<p class="muted">{s.loading ? t('components.ui.loading') : ''}</p>}>
        {props.children}
      </Show>
    </div>
  );
}
