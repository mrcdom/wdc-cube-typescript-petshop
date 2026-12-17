/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Subject `demo`: generated images (`/img`), progress of slow tasks (`/tasks`) and the demo controls
 * (`/_demo`). Public route and simulation come from the action (`@Action`); validation, from the implementation.
 */
import { Module } from '@nestjs/common';
import { ImagesController } from './images.controller';
import { TasksController } from './tasks.controller';
import { DemoController } from './demo.controller';

@Module({ controllers: [ImagesController, TasksController, DemoController] })
export class DemoModule {}
