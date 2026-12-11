/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { Show, type Element } from 'solid-js';
import type { ViewProps } from 'wdc-cube-solid';
import { ALLERGIES_MAX, PetDataTabScope } from 'petshop-frontend-presentation/pet-record';
import { t } from 'petshop-frontend-presentation/i18n';
import { Slot } from '../../../../components/slot';
import { Button, Checkbox, DateField, Fieldset, RadioGroup, Select, TextField } from '../../../../components/ui';

const indexOptions = (labels: readonly string[]) => labels.map((label, index) => ({ value: String(index), label }));

/** Data (registration and editing). */
export function PetDataTabView(props: ViewProps<PetDataTabScope>): Element {
  const s = props.scope;
  return (
    <form
      class="stack pet-form"
      onSubmit={(event) => {
        event.preventDefault();
        if (!s.readOnly) void s.onSave();
      }}
    >
      <Show when={s.isNew}>
        <Fieldset legend={t('pets.data.owner')}>
          <Slot scope={s.customerPicker} />
          <Show when={s.customerError}>
            <span class="field-error">{s.customerError}</span>
          </Show>
        </Fieldset>
      </Show>
      <Fieldset legend={t('pets.data.identification')}>
        <div class="form-grid">
          <TextField class="span-4" label={t('pets.data.name')} value={s.name} onInput={s.onSyncName} readOnly={s.readOnly} error={s.nameError} />
          <Select
            class="span-4"
            label={t('pets.data.species')}
            placeholder={t('pets.data.choose')}
            options={indexOptions(s.speciesOptions)}
            value={s.speciesIndex >= 0 ? String(s.speciesIndex) : undefined}
            onChange={(value) => s.onSyncSpecies(Number(value))}
            disabled={s.readOnly}
          />
          <Select
            class="span-4"
            label={s.loadingBreeds ? t('pets.data.breedLoading') : t('pets.data.breed')}
            options={indexOptions(s.breedOptions)}
            value={String(s.breedIndex)}
            onChange={(value) => s.onSyncBreed(Number(value))}
            disabled={s.readOnly || !s.speciesId}
          />
          <Select
            class="span-4"
            label={t('pets.data.size')}
            options={indexOptions(s.sizeOptions)}
            value={String(s.sizeIndex)}
            onChange={(value) => s.onSyncSize(Number(value))}
            disabled={s.readOnly}
          />
          <RadioGroup
            class="span-4 pet-sex"
            label={t('pets.data.sex')}
            options={[
              { value: 'M', label: t('pets.sexes.M') },
              { value: 'F', label: t('pets.sexes.F') },
            ]}
            value={s.sex}
            onChange={(value) => s.onSyncSex(value as 'M' | 'F')}
            disabled={s.readOnly}
          />
          <DateField class="span-4" label={t('pets.data.birth')} value={s.birth} onChange={s.onSyncBirth} error={s.birthError} readOnly={s.readOnly} />
          <TextField class="span-4" label={t('pets.data.coat')} value={s.coat} onInput={s.onSyncCoat} readOnly={s.readOnly} />
          <Checkbox class="span-8 pet-neutered" label={t('pets.data.neutered')} checked={s.neutered} onChange={s.onSyncNeutered} disabled={s.readOnly} />
          <TextField
            class="span-12"
            label={t('pets.data.allergies', { count: s.allergies.length, max: ALLERGIES_MAX })}
            multiline
            value={s.allergies}
            onInput={s.onSyncAllergies}
            readOnly={s.readOnly}
          />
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
          <Button type="submit" variant="primary" disabled={s.saving || (!s.dirty && !s.isNew)}>
            {s.saving ? t('pets.saving') : s.isNew ? t('pets.data.register') : t('common.save')}
          </Button>
        </div>
      </Show>
    </form>
  );
}
