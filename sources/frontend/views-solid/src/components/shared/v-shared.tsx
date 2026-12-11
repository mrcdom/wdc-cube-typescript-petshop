/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Views of the presentation components used by several screens: address with CEP, customer picker and the pet
 * card.
 */
import type { ViewFactory } from 'wdc-cube-solid';
import { AddressFormScope, CustomerPickerScope, PeriodPickerScope, ProductPickerScope } from 'petshop-frontend-presentation/components';
import { PetCardScope } from 'petshop-frontend-presentation/pets';
import { AddressFormView } from './v-shared/v-address-form';
import { CustomerPickerView } from './v-shared/v-customer-picker';
import { ProductPickerView } from './v-shared/v-product-picker';
import { PeriodPickerView } from './v-shared/v-period-picker';
import { PetCardView } from './v-shared/v-pet-card';
import './shared.css';

export { AddressFormView } from './v-shared/v-address-form';
export { CustomerPickerView } from './v-shared/v-customer-picker';
export { ProductPickerView } from './v-shared/v-product-picker';
export { PeriodPickerView } from './v-shared/v-period-picker';
export { PetCardView } from './v-shared/v-pet-card';

/** Registers the views of the shared components. */
export function registerViews(rv: typeof ViewFactory.register): void {
  rv(AddressFormScope, AddressFormView);
  rv(CustomerPickerScope, CustomerPickerView);
  rv(PetCardScope, PetCardView);
  rv(ProductPickerScope, ProductPickerView);
  rv(PeriodPickerScope, PeriodPickerView);
}
