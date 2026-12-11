/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Assunto `reports` no servidor: os Resources do painel e dos relatórios (a tabela que o roteador do worker usa).
 */
import type { ResourceClass } from '../../rest/resource';
import { DashboardGetResource } from './DashboardGetResource';
import { ReportGetResource } from './ReportGetResource';
import { ReportQueryResource } from './ReportQueryResource';

export { DashboardGetResource, ReportGetResource, ReportQueryResource };

/** Os Resources do assunto, na ordem de busca do roteador. */
export const REPORT_RESOURCES: readonly ResourceClass[] = [DashboardGetResource, ReportQueryResource, ReportGetResource];
