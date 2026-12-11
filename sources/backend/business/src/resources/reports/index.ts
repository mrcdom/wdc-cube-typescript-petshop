/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The `reports` subject on the server: the dashboard and report Resources (the table the worker router uses).
 */
import type { ResourceClass } from '../../rest/resource';
import { DashboardGetResource } from './DashboardGetResource';
import { ReportGetResource } from './ReportGetResource';
import { ReportQueryResource } from './ReportQueryResource';

export { DashboardGetResource, ReportGetResource, ReportQueryResource };

/** The subject's Resources, in the router's lookup order. */
export const REPORT_RESOURCES: readonly ResourceClass[] = [DashboardGetResource, ReportQueryResource, ReportGetResource];
