/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Superfície pública da área `customers` (subcaminho do pacote).
 */
export { CustomersKeys } from './customers.key';
export { CustomersPresenter, type CustomersWhere } from './customers.presenter';
export { CustomersScope } from './customers.scope';
export type { CepAddress, CustomerFields, CustomerRow, CustomerSituation } from 'petshop-shared-api';
export type { CustomerHistory } from 'petshop-shared-api';
export {
  CUSTOMER_PAGE_SIZE,
  CUSTOMER_SORT_CODES,
  CUSTOMER_SORTS,
  CUSTOMER_STATUS_CODES,
  CUSTOMER_STATUS_LABELS,
  CUSTOMER_STATUSES,
  SITUATION_LABELS,
  type CustomerSortCode,
  type CustomerStatus,
} from './customers-table';
export { isValidCpf, isValidEmail, isValidPhone } from './customer-rules';
export { CustomerFormScope, type UnitChoice } from './customer-form.scope';
export { CustomerListKeys } from './list/customer-list.key';
export { CustomerListPresenter } from './list/customer-list.presenter';
export { CustomerListScope, CustomerRowScope, type CustomerGridQuery } from './list/customer-list.scope';
export { CustomerNewKeys } from './list/new/customer-new.key';
export { CustomerNewPresenter } from './list/new/customer-new.presenter';
export { CustomerNewScope } from './list/new/customer-new.scope';
export { CUSTOMER_TABS, CustomerDetailKeys, type CustomerTab } from './detail/customer-detail.key';
export { CustomerDetailPresenter } from './detail/customer-detail.presenter';
export { CUSTOMER_TAB_LABELS, CustomerDetailScope } from './detail/customer-detail.scope';
export { CustomerPetsTabScope } from './detail/customer-pets-tab.scope';
export { CustomerEventScope, CustomerHistoryTabScope } from './detail/customer-history-tab.scope';
export { CustomerPetKeys } from './detail/pet/customer-pet.key';
export { CustomerPetPresenter } from './detail/pet/customer-pet.presenter';
export { CustomerDeleteKeys } from './detail/delete/customer-delete.key';
export { CustomerDeletePresenter } from './detail/delete/customer-delete.presenter';
export { CustomerDeleteScope } from './detail/delete/customer-delete.scope';
