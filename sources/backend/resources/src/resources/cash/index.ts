/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The `cash` subject on the server: the Resources for the day's cash register (the table the worker router uses).
 */
import type { ResourceClass } from '../../rest/resource';
import { CashMovementCreateResource } from './CashMovementCreateResource';
import { CashRegisterCloseResource } from './CashRegisterCloseResource';
import { CashRegisterCreateResource } from './CashRegisterCreateResource';
import { CashRegisterGetResource } from './CashRegisterGetResource';
import { CashRegisterQueryResource } from './CashRegisterQueryResource';

export { CashMovementCreateResource, CashRegisterCloseResource, CashRegisterCreateResource, CashRegisterGetResource, CashRegisterQueryResource };

/** The subject's Resources, in the router's lookup order (the same as the old routes). */
export const CASH_RESOURCES: readonly ResourceClass[] = [
  CashRegisterQueryResource,
  CashRegisterGetResource,
  CashRegisterCreateResource,
  CashMovementCreateResource,
  CashRegisterCloseResource,
];
