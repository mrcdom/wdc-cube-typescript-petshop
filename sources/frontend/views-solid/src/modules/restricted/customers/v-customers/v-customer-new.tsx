/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { type Element } from 'solid-js';
import type { ViewProps } from 'wdc-cube-solid';
import { CustomerNewScope } from 'petshop-frontend-presentation/customers';
import { Slot } from '../../../../components/slot';

/** New customer (dialog; the frame belongs to the root). */
export function CustomerNewView(props: ViewProps<CustomerNewScope>): Element {
  return <Slot scope={props.scope.form} />;
}
