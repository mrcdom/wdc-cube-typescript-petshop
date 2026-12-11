/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Assunto `units` no servidor: os Resources de unidades e usuários (a tabela que o roteador do worker usa).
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

/** Os Resources do assunto, na ordem de busca do roteador. */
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
