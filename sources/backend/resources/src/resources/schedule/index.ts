/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Assunto `schedule` no servidor: os Resources da agenda e dos serviços (a tabela que o roteador do worker usa).
 */
import type { ResourceClass } from '../../rest/resource';
import { FreeSlotQueryResource } from './FreeSlotQueryResource';
import { ServiceCategoryQueryResource } from './ServiceCategoryQueryResource';
import { ServiceCreateResource } from './ServiceCreateResource';
import { ServicePriceUpdateResource } from './ServicePriceUpdateResource';
import { ServiceQueryResource } from './ServiceQueryResource';
import { ServiceUpdateResource } from './ServiceUpdateResource';
import { VisitCreateResource } from './VisitCreateResource';
import { VisitEventCreateResource } from './VisitEventCreateResource';
import { VisitGetResource } from './VisitGetResource';
import { VisitQueryResource } from './VisitQueryResource';
import { VisitUpdateResource } from './VisitUpdateResource';

export {
  FreeSlotQueryResource,
  ServiceCategoryQueryResource,
  ServiceCreateResource,
  ServicePriceUpdateResource,
  ServiceQueryResource,
  ServiceUpdateResource,
  VisitCreateResource,
  VisitEventCreateResource,
  VisitGetResource,
  VisitQueryResource,
  VisitUpdateResource,
};

/** Os Resources do assunto, na ordem de busca do roteador (`/visits/free-slots` antes de `/visits/:id`). */
export const SCHEDULE_RESOURCES: readonly ResourceClass[] = [
  VisitQueryResource,
  FreeSlotQueryResource,
  VisitGetResource,
  VisitCreateResource,
  VisitUpdateResource,
  VisitEventCreateResource,
  ServiceCategoryQueryResource,
  ServiceQueryResource,
  ServiceCreateResource,
  ServiceUpdateResource,
  ServicePriceUpdateResource,
];
