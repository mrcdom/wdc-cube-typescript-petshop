/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Units and users (subject `units`, Settings). One controller per resource of the subject; each method
 * instantiates the core Resource with the dependencies, passes path and body through the action's fluent form and
 * returns the Outcome as the response (`execute`). Profiles come from the action (`@Action`); rules and
 * validation, from the Resource.
 */
import { Module } from '@nestjs/common';
import { UnitsController } from './units.controller';
import { UsersController } from './users.controller';

@Module({ controllers: [UnitsController, UsersController] })
export class UnitsModule {}
