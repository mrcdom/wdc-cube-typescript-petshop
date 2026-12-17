/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The `schedule` subject on the server: the schedule and service action implementations (the listeners installed at the server's boot, and the routes the worker's router uses).
 */
import type { ApiImpl } from '../../rest/api-impl';
import { FreeSlotQueryImpl } from './FreeSlotQueryImpl';
import { ServiceCategoryQueryImpl } from './ServiceCategoryQueryImpl';
import { ServiceCreateImpl } from './ServiceCreateImpl';
import { ServicePriceUpdateImpl } from './ServicePriceUpdateImpl';
import { ServiceQueryImpl } from './ServiceQueryImpl';
import { ServiceUpdateImpl } from './ServiceUpdateImpl';
import { VisitCreateImpl } from './VisitCreateImpl';
import { VisitEventCreateImpl } from './VisitEventCreateImpl';
import { VisitGetImpl } from './VisitGetImpl';
import { VisitQueryImpl } from './VisitQueryImpl';
import { VisitUpdateImpl } from './VisitUpdateImpl';

export {
  FreeSlotQueryImpl,
  ServiceCategoryQueryImpl,
  ServiceCreateImpl,
  ServicePriceUpdateImpl,
  ServiceQueryImpl,
  ServiceUpdateImpl,
  VisitCreateImpl,
  VisitEventCreateImpl,
  VisitGetImpl,
  VisitQueryImpl,
  VisitUpdateImpl,
};

/** The subject's implementations, in the router's lookup order (`/visits/free-slots` before `/visits/:id`). */
export const SCHEDULE_API: readonly ApiImpl[] = [
  new VisitQueryImpl(),
  new FreeSlotQueryImpl(),
  new VisitGetImpl(),
  new VisitCreateImpl(),
  new VisitUpdateImpl(),
  new VisitEventCreateImpl(),
  new ServiceCategoryQueryImpl(),
  new ServiceQueryImpl(),
  new ServiceCreateImpl(),
  new ServiceUpdateImpl(),
  new ServicePriceUpdateImpl(),
];
