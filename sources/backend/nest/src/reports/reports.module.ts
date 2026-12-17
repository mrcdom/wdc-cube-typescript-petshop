/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Dashboard and reports (subject `reports`). The query (unit, period and each report's parameters) goes as it came
 * to the action; the implementation checks it.
 */
import { Module } from '@nestjs/common';
import { DashboardController } from './dashboard.controller';
import { ReportsController } from './reports.controller';

@Module({ controllers: [DashboardController, ReportsController] })
export class ReportsModule {}
