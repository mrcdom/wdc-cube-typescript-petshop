/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The `customers` subject on the server: the customer and CEP action implementations (the listeners installed at the server's boot, and the routes the worker's router uses).
 */
import type { ApiImpl } from '../../rest/api-impl';
import { CepGetImpl } from './CepGetImpl';
import { CustomerCreateImpl } from './CustomerCreateImpl';
import { CustomerDeleteImpl } from './CustomerDeleteImpl';
import { CustomerFacetsGetImpl } from './CustomerFacetsGetImpl';
import { CustomerGetImpl } from './CustomerGetImpl';
import { CustomerHistoryGetImpl } from './CustomerHistoryGetImpl';
import { CustomerPetQueryImpl } from './CustomerPetQueryImpl';
import { CustomerQueryImpl } from './CustomerQueryImpl';
import { CustomerUpdateImpl } from './CustomerUpdateImpl';

export {
  CepGetImpl,
  CustomerCreateImpl,
  CustomerDeleteImpl,
  CustomerFacetsGetImpl,
  CustomerGetImpl,
  CustomerHistoryGetImpl,
  CustomerPetQueryImpl,
  CustomerQueryImpl,
  CustomerUpdateImpl,
};

/** The subject's implementations, in the router's lookup order. */
export const CUSTOMER_API: readonly ApiImpl[] = [
  new CustomerQueryImpl(),
  new CustomerFacetsGetImpl(),
  new CustomerGetImpl(),
  new CustomerCreateImpl(),
  new CustomerUpdateImpl(),
  new CustomerDeleteImpl(),
  new CustomerPetQueryImpl(),
  new CustomerHistoryGetImpl(),
];

/** The CEP (at the end of the table, as before). */
export const CEP_API: readonly ApiImpl[] = [new CepGetImpl()];
