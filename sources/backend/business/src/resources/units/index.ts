/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The `units` subject on the server: the unit and user action implementations (the listeners installed at the server's boot, and the routes the worker's router uses).
 */
import type { ApiImpl } from '../../rest/api-impl';
import { UnitGetImpl } from './UnitGetImpl';
import { UnitQueryImpl } from './UnitQueryImpl';
import { UnitUpdateImpl } from './UnitUpdateImpl';
import { UserCreateImpl } from './UserCreateImpl';
import { UserDeleteImpl } from './UserDeleteImpl';
import { UserGetImpl } from './UserGetImpl';
import { UserQueryImpl } from './UserQueryImpl';
import { UserUpdateImpl } from './UserUpdateImpl';

export { UnitGetImpl, UnitQueryImpl, UnitUpdateImpl, UserCreateImpl, UserDeleteImpl, UserGetImpl, UserQueryImpl, UserUpdateImpl };

/** The subject's implementations, in the router's lookup order. */
export const UNIT_API: readonly ApiImpl[] = [
  new UnitQueryImpl(),
  new UnitGetImpl(),
  new UnitUpdateImpl(),
  new UserQueryImpl(),
  new UserGetImpl(),
  new UserCreateImpl(),
  new UserUpdateImpl(),
  new UserDeleteImpl(),
];
