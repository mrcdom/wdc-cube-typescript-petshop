/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { For, Show, type Element } from 'solid-js';
import { t } from 'petshop-frontend-presentation/i18n';
import type { ViewProps } from 'wdc-cube-solid';
import { ServiceNewScope } from 'petshop-frontend-presentation/services';
import { Button, Select, TextField } from '../../../../components/ui';

/** Serviço novo (diálogo). */
export function ServiceNewView(props: ViewProps<ServiceNewScope>): Element {
  const s = props.scope;
  return (
    <div class="stack">
      <Show when={s.failure}>
        <p class="form-error" role="alert">
          {s.failure}
        </p>
      </Show>
      <div class="form-grid">
        <TextField class="span-12" label={t('services.form.name')} value={s.name} onInput={s.onSyncName} error={s.nameError ?? undefined} autofocus />
        <Select
          class="span-8"
          label={t('services.form.category')}
          placeholder={t('services.form.choose')}
          options={s.categories.map((category, index) => ({ value: String(index), label: category.label }))}
          value={s.categoryIndex < 0 ? '' : String(s.categoryIndex)}
          onChange={(value) => s.onPickCategory(Number(value))}
          error={s.categoryError ?? undefined}
        />
        <TextField class="span-4" label={t('services.form.minutes')} value={s.minutesText} onInput={s.onSyncMinutes} error={s.minutesError ?? undefined} />
        <For each={s.sizes}>
          {(size) => (
            <TextField
              class="span-3"
              label={t('services.form.price', { size: s.sizeLabels[size] })}
              value={s.prices[size]}
              onInput={(text) => s.onSyncPrice(size, text)}
              error={s.priceError(size) ?? undefined}
              placeholder={t('services.form.pricePlaceholder')}
            />
          )}
        </For>
      </div>
      <div class="form-actions">
        <Button onClick={() => void s.onClose()}>{t('common.cancel')}</Button>
        <Button variant="primary" disabled={s.saving} onClick={() => void s.onSave()}>
          {s.saving ? t('services.saving') : t('services.save')}
        </Button>
      </div>
    </div>
  );
}
