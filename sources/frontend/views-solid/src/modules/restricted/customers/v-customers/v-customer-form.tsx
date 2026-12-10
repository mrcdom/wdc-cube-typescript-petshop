/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 */
import { Show, type Element } from 'solid-js';
import type { ViewProps } from 'wdc-cube-solid';
import { CustomerFormScope } from 'petshop-frontend-presentation/customers';
import { formatCpf, formatPhone } from 'petshop-frontend-presentation/domain';
import { t } from 'petshop-frontend-presentation/i18n';
import { Slot } from '../../../../components/slot';
import { Button, Checkbox, Fieldset, Select, TextField } from '../../../../components/ui';

/** Formulário do tutor (ficha e novo). */
export function CustomerFormView(props: ViewProps<CustomerFormScope>): Element {
  const s = props.scope;
  const units = () => s.units.map((unit) => ({ value: String(unit.id), label: unit.label }));
  return (
    <form
      class="stack customer-form"
      onSubmit={(event) => {
        event.preventDefault();
        if (!s.readOnly) void s.onSave();
      }}
    >
      <Fieldset legend={t('customers.form.identification')}>
        <div class="form-grid">
          <TextField class="span-6" label={t('customers.form.fullName')} value={s.name} onInput={s.onSyncName} readOnly={s.readOnly} error={s.nameError} />
          <TextField class="span-3" label={t('customers.form.cpf')} value={formatCpf(s.cpf)} onInput={s.onSyncCpf} readOnly={s.readOnly} error={s.cpfError} />
          <TextField
            class="span-3"
            label={t('customers.form.email')}
            type="email"
            value={s.email}
            onInput={s.onSyncEmail}
            readOnly={s.readOnly}
            error={s.emailError}
          />
          <TextField
            class="span-3"
            label={t('customers.form.phone')}
            type="tel"
            value={formatPhone(s.phone)}
            onInput={s.onSyncPhone}
            readOnly={s.readOnly}
            error={s.phoneError}
          />
          <TextField
            class="span-3"
            label={t('customers.form.phone2')}
            type="tel"
            value={formatPhone(s.phone2)}
            onInput={s.onSyncPhone2}
            readOnly={s.readOnly}
            error={s.phone2Error}
          />
        </div>
      </Fieldset>
      <Show when={s.address}>
        {(address) => (
          <Fieldset legend={t('customers.form.address')}>
            <Slot scope={address()} />
          </Fieldset>
        )}
      </Show>
      <Fieldset legend={t('customers.form.relationship')}>
        <div class="form-grid">
          <Select
            class="span-4"
            label={t('customers.form.unit')}
            options={units()}
            value={String(s.unitId)}
            onChange={(value) => s.onSyncUnit(Number(value))}
            disabled={s.readOnly}
          />
          <div class="span-8">
            <Slot scope={s.referrer} />
          </div>
          <Checkbox class="span-12" label={t('customers.form.marketing')} checked={s.marketing} onChange={s.onSyncMarketing} disabled={s.readOnly} />
        </div>
      </Fieldset>
      <Show when={s.error}>
        <p class="form-error" role="alert">
          {s.error}
        </p>
      </Show>
      <Show when={!s.readOnly}>
        <div class="form-actions">
          <Button disabled={s.saving} onClick={() => void s.onCancel()}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" variant="primary" disabled={s.saving || !s.dirty}>
            {s.saving ? t('customers.saving') : t('common.save')}
          </Button>
        </div>
      </Show>
    </form>
  );
}
