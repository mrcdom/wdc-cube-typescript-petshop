/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Schedule and services (subject `schedule`). One controller per prefix; each method instantiates the core Resource
 * with the dependencies, passes path, query and body through the action's fluent form and returns the Outcome as the
 * response (`execute`). Profiles come from the action (`@Action`); rules and validation, from the Resource. Fixed
 * routes come before parameterized ones (`free-slots` before `:id`, `categories` and `prices` before `:id`).
 */
import { Module } from '@nestjs/common';
import { VisitsController } from './visits.controller';
import { ServicesController } from './services.controller';

@Module({ controllers: [VisitsController, ServicesController] })
export class ScheduleModule {}
