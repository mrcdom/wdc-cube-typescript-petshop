/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 */
import { type Element } from 'solid-js';
import type { ViewProps } from 'wdc-cube-solid';
import { CustomerNewScope } from 'petshop-frontend-presentation/customers';
import { Slot } from '../../../../components/slot';

/** Novo tutor (diálogo; o quadro é da raiz). */
export function CustomerNewView(props: ViewProps<CustomerNewScope>): Element {
  return <Slot scope={props.scope.form} />;
}
