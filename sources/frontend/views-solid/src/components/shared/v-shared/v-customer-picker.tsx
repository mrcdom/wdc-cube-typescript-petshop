/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 */
import { type Element } from 'solid-js';
import type { ViewProps } from 'wdc-cube-solid';
import { CustomerPickerScope } from 'petshop-frontend-presentation/components';
import { Autocomplete } from '../../ui';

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
