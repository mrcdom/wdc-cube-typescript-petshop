/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Units and users (subject `units`, Settings). One controller per resource of the subject; each method
 * fills the action from the request (`filled`), runs it (its listener: the implementation in the core) and returns
 * its Outcome as the response (`replyOf`). Profiles come from the action (`@Action`); rules and validation, from the
 * implementation.
 */
import { Module } from '@nestjs/common';
import { UnitsController } from './units.controller';
import { UsersController } from './users.controller';

@Module({ controllers: [UnitsController, UsersController] })
export class UnitsModule {}
