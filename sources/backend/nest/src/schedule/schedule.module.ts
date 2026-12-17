/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Schedule and services (subject `schedule`). One controller per prefix; each method hands the request (`@Input`)
 * to the action's implementation in the core (`implement`), which returns its Outcome as the response. Profiles
 * come from the action (`@Action`); rules and validation, from the implementation. Fixed
 * routes come before parameterized ones (`free-slots` before `:id`, `categories` and `prices` before `:id`).
 */
import { Module } from '@nestjs/common';
import { VisitsController } from './visits.controller';
import { ServicesController } from './services.controller';

@Module({ controllers: [VisitsController, ServicesController] })
export class ScheduleModule {}
