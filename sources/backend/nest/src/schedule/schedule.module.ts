/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Schedule and services (subject `schedule`). One controller per prefix; each method fills the action from the
 * request (`filled`), runs it (its listener: the implementation in the core) and returns its Outcome as the response
 * (`replyOf`). Profiles come from the action (`@Action`); rules and validation, from the implementation. Fixed
 * routes come before parameterized ones (`free-slots` before `:id`, `categories` and `prices` before `:id`).
 */
import { Module } from '@nestjs/common';
import { VisitsController } from './visits.controller';
import { ServicesController } from './services.controller';

@Module({ controllers: [VisitsController, ServicesController] })
export class ScheduleModule {}
