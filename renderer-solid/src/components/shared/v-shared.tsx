/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Views dos componentes da apresentação usados por várias telas: endereço com CEP, seletor de tutor e o cartão
 * de pet.
 */
import { Show, type Element } from 'solid-js';
import type { ViewFactory, ViewProps } from 'wdc-cube-solid';
import { AddressFormScope, COMPLEMENT_MAX, CustomerPickerScope, PeriodPickerScope, ProductPickerScope } from 'petshop-presentation/components';
import { PetCardScope } from 'petshop-presentation/pets';
import { Autocomplete, Select, TextField } from '../ui';
import './shared.css';

/** Endereço: CEP (consulta a cidade), rua, número, bairro e complemento. */
export function AddressFormView(props: ViewProps<AddressFormScope>): Element {
  const s = props.scope;
  return (
    <div class="form-grid">
      <TextField
        class="span-3"
        label="CEP"
        value={s.cepLabel}
        onInput={s.onSyncCep}
        onEnter={() => void s.onLookup()}
        readOnly={s.readOnly}
        error={s.cepError}
        placeholder="00000-000"
      />
      <div class="span-9 address-city">
        <Show when={s.looking} fallback={<strong>{s.cityLabel}</strong>}>
          <span class="muted">Consultando o CEP…</span>
        </Show>
      </div>
      <TextField class="span-9" label="Rua" value={s.street} onInput={s.onSyncStreet} readOnly={s.readOnly} error={s.streetError} />
      <TextField class="span-3" label="Número" value={s.number} onInput={s.onSyncNumber} readOnly={s.readOnly} error={s.numberError} />
      <TextField class="span-6" label="Bairro" value={s.district} onInput={s.onSyncDistrict} readOnly={s.readOnly} />
      <TextField
        class="span-6"
        label={`Complemento (${s.complement.length}/${COMPLEMENT_MAX})`}
        value={s.complement}
        onInput={s.onSyncComplement}
        readOnly={s.readOnly}
        placeholder="apto, bloco, referência"
      />
    </div>
  );
}

/** Seletor de tutor (busca por nome, CPF ou telefone). */
export function CustomerPickerView(props: ViewProps<CustomerPickerScope>): Element {
  const s = props.scope;
  return (
    <Autocomplete
      label={s.caption}
      placeholder={s.emptyText}
      text={s.text}
      onText={s.onSyncText}
      selectedId={s.selectedId}
      selectedLabel={s.selectedLabel}
      find={(text) => s.find(text)}
      onPick={(id) => void s.onPick(id)}
      onClear={() => void s.onClear()}
      readOnly={s.readOnly}
      error={s.errorMessage}
    />
  );
}

/**
 * Seletor de produto. Aqui a busca é do presenter (`onSearch` preenche `options`); a view espera a ação e mostra
 * o que ficou no scope.
 */
export function ProductPickerView(props: ViewProps<ProductPickerScope>): Element {
  const s = props.scope;
  return (
    <div class="stack product-picker">
      <Autocomplete
        label={s.caption}
        placeholder="Nome, SKU ou código de barras"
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
        <span class="field-description">Escolhido: {s.selectedLabel}</span>
      </Show>
    </div>
  );
}

/** Seletor de período ("Últimos 30 dias"). */
export function PeriodPickerView(props: ViewProps<PeriodPickerScope>): Element {
  const s = props.scope;
  return (
    <Select
      class="period-picker"
      label={s.caption || undefined}
      ariaLabel={s.caption ? undefined : 'Período'}
      options={s.options.map((option) => ({ value: option.code, label: option.label }))}
      value={s.period}
      onChange={(value) => void s.onPick(value)}
    />
  );
}

/** Cartão de pet: retrato, nome, espécie e raça, detalhes e tutor. */
export function PetCardView(props: ViewProps<PetCardScope>): Element {
  const s = props.scope;
  return (
    <button type="button" class="pet-card" onClick={() => void s.onOpen()}>
      <img class="pet-card-photo" src={s.photoUrl} alt="" loading="lazy" />
      <span class="pet-card-name">{s.name}</span>
      <span class="pet-card-kind">{s.kindLabel}</span>
      <span class="pet-card-detail">{s.detailLabel}</span>
      <Show when={s.customerName}>
        <span class="pet-card-owner">Tutor: {s.customerName}</span>
      </Show>
    </button>
  );
}

/** Registra as views dos componentes compartilhados. */
export function registerViews(rv: typeof ViewFactory.register): void {
  rv(AddressFormScope, AddressFormView);
  rv(CustomerPickerScope, CustomerPickerView);
  rv(PetCardScope, PetCardView);
  rv(ProductPickerScope, ProductPickerView);
  rv(PeriodPickerScope, PeriodPickerView);
}
