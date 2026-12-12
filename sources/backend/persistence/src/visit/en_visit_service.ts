/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { Table } from 'wdc-persistence-sql';

/** The `visit_services` child table (owned by the visit). */
export class EnVisitService extends Table {
  static readonly EN_VISIT_SERVICE = new EnVisitService();

  constructor(alias?: string) {
    super('visit_services', alias);
  }

  readonly VISIT_ID = this.column<number>('visit_id', { primaryKey: true });
  readonly POS = this.column<number>('pos', { primaryKey: true });
  readonly SERVICE_ID = this.column<number>('service_id');
}

/** The table, without alias (writes). */
export const EN_VISIT_SERVICE = EnVisitService.EN_VISIT_SERVICE;
