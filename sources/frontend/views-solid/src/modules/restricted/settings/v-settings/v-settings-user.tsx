/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 */
import { For, Show, type Element } from 'solid-js';
import type { ViewProps } from 'wdc-cube-solid';
import { t } from 'petshop-frontend-presentation/i18n';
import { SettingsUserScope } from 'petshop-frontend-presentation/settings';
import { Button, Checkbox, Select, TextField } from '../../../../components/ui';
import { indexed } from './helpers';

/** Usuário (diálogo). */
export function SettingsUserView(props: ViewProps<SettingsUserScope>): Element {
  const s = props.scope;
  return (
    <div class="stack">
      <Show when={s.message}>
        <p class="form-error" role="alert">
          {s.message}
        </p>
      </Show>
      <Show when={!s.loading} fallback={<p class="muted">{t('components.ui.loading')}</p>}>
        <div class="form-grid">
          <TextField class="span-8" label={t('settings.user.name')} value={s.name} onInput={s.onSyncName} />
          <TextField class="span-4" label={t('settings.user.login')} value={s.login} onInput={s.onSyncLogin} autocomplete="off" />
          <Select
            class="span-6"
            label={t('settings.user.profile')}
            options={indexed(s.profileOptions)}
            value={String(s.profileIndex)}
            onChange={(v) => s.onSyncProfile(Number(v))}
            disabled={s.isSelf}
          />
          <TextField
            class="span-6"
            type="password"
            label={t('settings.user.password')}
            value={s.password}
            onInput={s.onSyncPassword}
            description={s.passwordHint}
            autocomplete="new-password"
          />
        </div>
        <fieldset class="fieldset">
          <legend class="fieldset-legend">{t('settings.user.units')}</legend>
          <div class="user-units">
            <For each={s.units}>{(unit) => <Checkbox label={unit.label} checked={unit.checked} onChange={(checked) => s.onSyncUnit(unit.id, checked)} />}</For>
          </div>
        </fieldset>
        <Show when={s.confirmingDelete}>
          <div class="confirm-box" role="alertdialog" aria-label={t('settings.user.confirmAria')}>
            <span>{t('settings.user.confirm', { name: s.name || t('settings.user.thisUser') })}</span>
            <div class="spacer" />
            <Button onClick={() => void s.onCancelDelete()}>{t('settings.user.keep')}</Button>
            <Button variant="danger" onClick={() => void s.onDelete()}>
              {t('settings.user.remove')}
            </Button>
          </div>
        </Show>
        <div class="form-actions">
          <Show when={!s.isNew && !s.isSelf && !s.confirmingDelete}>
            <Button variant="danger" onClick={() => void s.onAskDelete()}>
              {t('settings.user.remove')}
            </Button>
          </Show>
          <div class="spacer" />
          <Button onClick={() => void s.onClose()}>{t('common.cancel')}</Button>
          <Button variant="primary" disabled={s.saving} onClick={() => void s.onSave()}>
            {s.saving ? t('settings.saving') : t('settings.save')}
          </Button>
        </div>
      </Show>
    </div>
  );
}
