/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { Show, type Element } from 'solid-js';
import type { ViewProps } from 'wdc-cube-solid';
import { t } from 'petshop-frontend-presentation/i18n';
import { ProductPickerScope } from 'petshop-frontend-presentation/components';
import { Autocomplete } from '../../ui';

/**
 * Product picker. Here the search belongs to the presenter (`onSearch` fills `options`); the view awaits the action and
 * shows what was left in the scope.
 */
export function ProductPickerView(props: ViewProps<ProductPickerScope>): Element {
  const s = props.scope;
  return (
    <div class="stack product-picker">
      <Autocomplete
        label={s.caption}
        placeholder={t('components.productPicker.placeholder')}
        text={s.text}
        onText={s.onSyncText}
        selectedId={undefined}
        selectedLabel=""
        find={async (text) => {
          await s.onSearch(text);
          return s.options;
        }}
        onPick={(id) => void s.onPick(id)}
        onClear={() => s.onSyncText('')}
        readOnly={!s.enabled}
      />
      <Show when={s.selectedId !== undefined && s.selectedLabel}>
        <span class="field-description">{t('components.productPicker.chosen', { label: s.selectedLabel })}</span>
      </Show>
    </div>
  );
}
