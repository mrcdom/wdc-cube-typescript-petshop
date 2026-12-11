/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { type Element } from 'solid-js';
import type { ViewProps } from 'wdc-cube-solid';
import { t } from 'petshop-frontend-presentation/i18n';
import { PeriodPickerScope } from 'petshop-frontend-presentation/components';
import { Select } from '../../ui';

/** Period picker ("Last 30 days"). */
export function PeriodPickerView(props: ViewProps<PeriodPickerScope>): Element {
  const s = props.scope;
  return (
    <Select
      class="period-picker"
      label={s.caption || undefined}
      ariaLabel={s.caption ? undefined : t('components.period.aria')}
      options={s.options.map((option) => ({ value: option.code, label: option.label }))}
      value={s.period}
      onChange={(value) => void s.onPick(value)}
    />
  );
}
