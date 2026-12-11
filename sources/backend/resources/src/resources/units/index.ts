/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The `units` subject on the server: the unit and user Resources (the table the worker router uses).
 */
import type { ResourceClass } from '../../rest/resource';
import { UnitGetResource } from './UnitGetResource';
import { UnitQueryResource } from './UnitQueryResource';
import { UnitUpdateResource } from './UnitUpdateResource';
import { UserCreateResource } from './UserCreateResource';
import { UserDeleteResource } from './UserDeleteResource';
import { UserGetResource } from './UserGetResource';
import { UserQueryResource } from './UserQueryResource';
import { UserUpdateResource } from './UserUpdateResource';

export {
  UnitGetResource,
  UnitQueryResource,
  UnitUpdateResource,
  UserCreateResource,
  UserDeleteResource,
  UserGetResource,
  UserQueryResource,
  UserUpdateResource,
};

/** The subject's Resources, in the router's lookup order. */
export const UNIT_RESOURCES: readonly ResourceClass[] = [
  UnitQueryResource,
  UnitGetResource,
  UnitUpdateResource,
  UserQueryResource,
  UserGetResource,
  UserCreateResource,
  UserUpdateResource,
  UserDeleteResource,
];
