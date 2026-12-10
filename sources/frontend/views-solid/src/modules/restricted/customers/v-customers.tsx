/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Tutores: lista paginada no servidor, ficha com abas (dados, pets, histórico), novo tutor e exclusão.
 */
import type { ViewFactory } from 'wdc-cube-solid';
import {
  CustomerDeleteScope,
  CustomerDetailScope,
  CustomerFormScope,
  CustomerHistoryTabScope,
  CustomerListScope,
  CustomerNewScope,
  CustomerPetsTabScope,
} from 'petshop-frontend-presentation/customers';
import { CustomerListView } from './v-customers/v-customer-list';
import { CustomerFormView } from './v-customers/v-customer-form';
import { CustomerNewView } from './v-customers/v-customer-new';
import { CustomerDetailView } from './v-customers/v-customer-detail';
import { CustomerPetsTabView } from './v-customers/v-customer-pets-tab';
import { CustomerHistoryTabView } from './v-customers/v-customer-history-tab';
import { CustomerDeleteView } from './v-customers/v-customer-delete';
import './customers.css';

export { CustomerListView } from './v-customers/v-customer-list';
export { CustomerFormView } from './v-customers/v-customer-form';
export { CustomerNewView } from './v-customers/v-customer-new';
export { CustomerDetailView } from './v-customers/v-customer-detail';
export { CustomerPetsTabView } from './v-customers/v-customer-pets-tab';
export { CustomerHistoryTabView } from './v-customers/v-customer-history-tab';
export { CustomerDeleteView } from './v-customers/v-customer-delete';

/** Registra as views de tutores. */
export function registerViews(rv: typeof ViewFactory.register): void {
  rv(CustomerListScope, CustomerListView);
  rv(CustomerFormScope, CustomerFormView);
  rv(CustomerNewScope, CustomerNewView);
  rv(CustomerDetailScope, CustomerDetailView);
  rv(CustomerPetsTabScope, CustomerPetsTabView);
  rv(CustomerHistoryTabScope, CustomerHistoryTabView);
  rv(CustomerDeleteScope, CustomerDeleteView);
}
