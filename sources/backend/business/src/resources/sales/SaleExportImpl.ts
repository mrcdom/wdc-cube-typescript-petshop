/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /sales/export` on the server: all rows of the query, sorted, up to the cap. Read through the analytics
 * (`PetshopRepo.analytics`): the first rows of the order by `saleRows` (a `stream` of the index, or SQL's rows sorted
 * in the service), how many there are, and the sum of the paid ones before the search (`saleTotalsByDay`).
 */
import { SaleExport } from 'petshop-shared-api';
import type { SaleRowOrder } from 'petshop-backend-domain';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';
import { saleRowOf } from '../shared-data';
import { SALE_EXPORT_LIMIT, saleFilterCriteria, withStatus } from './sale_mapping';

/** The export's order when the action asks for none: the newest first. */
const NEWEST_FIRST: readonly SaleRowOrder[] = [{ field: 'at', desc: true }];

export class SaleExportImpl extends ApiImpl<SaleExport> {
  constructor() {
    super(SaleExport);
  }

  async execute(action: SaleExport, session: ServerSession): Promise<SaleExport.Outcome> {
    const caller = { repo: session.repo, user: session.currentUser };
    const { analytics } = session.repo;
    const { units, ofUnit } = await saleFilterCriteria(caller, action);
    const criteria = () => withStatus(ofUnit(units).search().words(action.search), action.status);
    // the codec takes only the fields of `SALE_SORT_FIELDS`
    const order = action.sort.length ? (action.sort as readonly SaleRowOrder[]) : NEWEST_FIRST;
    // one read after the other: they may share a connection
    const items = [];
    for await (const sale of analytics.saleRows(criteria(), order, SALE_EXPORT_LIMIT)) items.push(saleRowOf(sale));
    const total = await analytics.saleCount(criteria());
    // the paid ones of the filters, before the search (none when the status asked for is another)
    let sum = 0;
    if (!action.status || action.status === 'paid') {
      for (const day of await analytics.saleTotalsByDay(ofUnit(units).status().eq('paid'))) sum += day.total;
    }
    return action.outcome({ rows: { items, total, sum } });
  }
}
