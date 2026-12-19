/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The sales screen's CSV export: every sale of the query fetched (`sales-api.ts`), the file's content built
 * (`sales-table.ts`) and handed to the platform's save service (rule 14: the content is the presentation's, saving is
 * the platform's). Returns the note the screen shows; a failure is the caller's.
 */
import { I18n, t } from '../../../../i18n/i18n';
import { FileSaver } from '../../../../infra/index';
import { exportSales } from './sales-api';
import { salesCsv } from './sales-table';
import type { SalesQuery } from './sales.types';

/** Builds the CSV of all sales of `query`, saves it and returns the note (all of them, or how many of the total). */
export async function exportSalesCsv(query: SalesQuery): Promise<string> {
  const result = await exportSales(query);
  const csv = salesCsv(result.items);
  FileSaver.INSTANCE.save(t('sales.csvFile', { period: query.period }), new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  return result.total > result.items.length
    ? t('sales.exportPartial', { count: I18n.INSTANCE.number(result.items.length), total: I18n.INSTANCE.number(result.total) })
    : t('sales.exportDone', { count: I18n.INSTANCE.number(result.items.length) });
}
