/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Assunto `customers` no servidor: os Resources de tutores e CEP (a tabela que o roteador do worker usa).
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

/** Os Resources do assunto, na ordem de busca do roteador. */
export const CUSTOMER_RESOURCES: readonly ResourceClass[] = [
  CustomerQueryResource,
  CustomerGetResource,
  CustomerCreateResource,
  CustomerUpdateResource,
  CustomerDeleteResource,
  CustomerPetQueryResource,
  CustomerHistoryGetResource,
];

/** O CEP (no fim da tabela, como antes). */
export const CEP_RESOURCES: readonly ResourceClass[] = [CepGetResource];
