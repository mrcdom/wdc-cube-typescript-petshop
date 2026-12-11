/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The `customers` subject on the server: the customer and CEP Resources (the table the worker router uses).
 */
import type { ResourceClass } from '../../rest/resource';
import { CepGetResource } from './CepGetResource';
import { CustomerCreateResource } from './CustomerCreateResource';
import { CustomerDeleteResource } from './CustomerDeleteResource';
import { CustomerGetResource } from './CustomerGetResource';
import { CustomerHistoryGetResource } from './CustomerHistoryGetResource';
import { CustomerPetQueryResource } from './CustomerPetQueryResource';
import { CustomerQueryResource } from './CustomerQueryResource';
import { CustomerUpdateResource } from './CustomerUpdateResource';

export {
  CepGetResource,
  CustomerCreateResource,
  CustomerDeleteResource,
  CustomerGetResource,
  CustomerHistoryGetResource,
  CustomerPetQueryResource,
  CustomerQueryResource,
  CustomerUpdateResource,
};

/** The subject's Resources, in the router's lookup order. */
export const CUSTOMER_RESOURCES: readonly ResourceClass[] = [
  CustomerQueryResource,
  CustomerGetResource,
  CustomerCreateResource,
  CustomerUpdateResource,
  CustomerDeleteResource,
  CustomerPetQueryResource,
  CustomerHistoryGetResource,
];

/** The CEP (at the end of the table, as before). */
export const CEP_RESOURCES: readonly ResourceClass[] = [CepGetResource];
