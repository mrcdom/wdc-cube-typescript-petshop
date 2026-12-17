/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The server's implementations of the actions (`ApiImpl`) and their installation: at its boot, before anything else,
 * a server (the worker's API, Nest) makes each implementation the listener of its action's class, so the actions its
 * own code runs (`new XxxVerb(…).run(serverSession)`) run in the process. The order is the router's lookup order
 * (fixed paths before parameterized ones with the same prefix).
 */
import type { ApiImpl } from './rest/api-impl';
import { CAMPAIGN_API } from './resources/campaigns/index';
import { CASH_API } from './resources/cash/index';
import { CATALOG_API } from './resources/catalog/index';
import { CEP_API, CUSTOMER_API } from './resources/customers/index';
import { DEMO_API } from './resources/demo/index';
import { FILE_API } from './resources/files/index';
import { PET_API } from './resources/pets/index';
import { REPORT_API } from './resources/reports/index';
import { SALE_API } from './resources/sales/index';
import { SCHEDULE_API } from './resources/schedule/index';
import { SESSION_API } from './resources/session/index';
import { STOCK_API } from './resources/stock/index';
import { SUPPLIER_API } from './resources/suppliers/index';
import { UNIT_API } from './resources/units/index';

/** Every implementation of an action, in the router's lookup order. */
export const SERVER_API: readonly ApiImpl[] = [
  ...SESSION_API,
  ...UNIT_API,
  ...CUSTOMER_API,
  ...PET_API,
  ...CEP_API,
  ...SCHEDULE_API,
  ...CATALOG_API,
  ...STOCK_API,
  ...SUPPLIER_API,
  ...SALE_API,
  ...CASH_API,
  ...CAMPAIGN_API,
  ...REPORT_API,
  ...FILE_API,
  ...DEMO_API,
];

/** Installs every implementation as its action's listener (idempotent: the implementations keep no state). */
export function installServerApi(): void {
  for (const impl of SERVER_API) impl.install();
}
