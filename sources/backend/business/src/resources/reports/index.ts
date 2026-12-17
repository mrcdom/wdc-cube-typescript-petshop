/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The `reports` subject on the server: the dashboard and report action implementations (the listeners installed at the server's boot, and the routes the worker's router uses).
 */
import type { ApiImpl } from '../../rest/api-impl';
import { DashboardGetImpl } from './DashboardGetImpl';
import { ReportGetImpl } from './ReportGetImpl';
import { ReportQueryImpl } from './ReportQueryImpl';

export { DashboardGetImpl, ReportGetImpl, ReportQueryImpl };

/** The subject's implementations, in the router's lookup order. */
export const REPORT_API: readonly ApiImpl[] = [new DashboardGetImpl(), new ReportQueryImpl(), new ReportGetImpl()];
