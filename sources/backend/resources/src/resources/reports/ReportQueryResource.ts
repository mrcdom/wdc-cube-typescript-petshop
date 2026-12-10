/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `GET /relatorios` no servidor: os nomes da tabela de relatórios.
 */
import { ReportQuery, type ReportName } from 'petshop-shared-api';
import type { ServerSession } from '../../rest/server-session';
import { REPORTS } from './report_table';

export class ReportQueryResource extends ReportQuery {
  override async run(_session: ServerSession): Promise<ReportQuery.Outcome> {
    return this.outcome({ names: Object.keys(REPORTS) as ReportName[] });
  }
}
