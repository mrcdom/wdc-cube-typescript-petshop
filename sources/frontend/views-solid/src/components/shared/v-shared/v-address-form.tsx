/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { Show, type Element } from 'solid-js';
import type { ViewProps } from 'wdc-cube-solid';
import { t } from 'petshop-frontend-presentation/i18n';
import { AddressFormScope, COMPLEMENT_MAX } from 'petshop-frontend-presentation/components';
import { TextField } from '../../ui';

/** Address: CEP (looks up the city), street, number, district and complement. */
export function AddressFormView(props: ViewProps<AddressFormScope>): Element {
  const s = props.scope;
  return (
    <div class="form-grid">
      <TextField
        class="span-3"
        label={t('components.address.cep')}
        value={s.cepLabel}
        onInput={s.onSyncCep}
        onEnter={() => void s.onLookup()}
        readOnly={s.readOnly}
        error={s.cepError}
        placeholder="00000-000"
      />
      <div class="span-9 address-city">
        <Show when={s.looking} fallback={<strong>{s.cityLabel}</strong>}>
          <span class="muted">{t('components.address.looking')}</span>
        </Show>
      </div>
      <TextField class="span-9" label={t('components.address.street')} value={s.street} onInput={s.onSyncStreet} readOnly={s.readOnly} error={s.streetError} />
      <TextField class="span-3" label={t('components.address.number')} value={s.number} onInput={s.onSyncNumber} readOnly={s.readOnly} error={s.numberError} />
      <TextField class="span-6" label={t('components.address.district')} value={s.district} onInput={s.onSyncDistrict} readOnly={s.readOnly} />
      <TextField
        class="span-6"
        label={t('components.address.complement', { length: String(s.complement.length), max: String(COMPLEMENT_MAX) })}
        value={s.complement}
        onInput={s.onSyncComplement}
        readOnly={s.readOnly}
        placeholder={t('components.address.complementHint')}
      />
    </div>
  );
}
