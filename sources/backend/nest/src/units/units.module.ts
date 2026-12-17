/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Units and users (subject `units`, Settings). One controller per resource of the subject; each method
 * hands the request (`@Input`) to the action's implementation in the core (`implement`), which returns its
 * Outcome as the response. Profiles come from the action (`@Action`); rules and validation, from the
 * implementation.
 */
import { Module } from '@nestjs/common';
import { UnitsController } from './units.controller';
import { UsersController } from './users.controller';

@Module({ controllers: [UnitsController, UsersController] })
export class UnitsModule {}
