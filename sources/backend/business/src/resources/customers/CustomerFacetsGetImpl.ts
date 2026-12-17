/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /customers/facets` on the server: the counts of the list's panel, read from the list's repository
 * (`PetshopRepo.customerList`: the index or SQL) under the list's filters, each facet without its own filter (the
 * filters again with the facet's value in place of the chosen one):
 *
 * - the total, every filter applied;
 * - each situation's (on today, as the list reads it);
 * - each unit's, every unit (in the order of their names).
 *
 * The counts of each value under the other filters (`countEach`: one aggregate over the index, one count each over
 * SQL).
 */
import { CUSTOMER_SITUATIONS, CustomerFacetsGet, type CustomerFacets, type CustomerSituation } from 'petshop-shared-api';
import { CustomerCriteria, fetchAll, UnitCriteria } from 'petshop-backend-domain';
import { ProjectionValues } from 'wdc-persistence-domain';
import { compareValues } from '../../query';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';
import { today } from './customer_mapping';

const PV = ProjectionValues.INSTANCE;

/** The list's filters. */
interface CustomerListFilters {
  search?: string | undefined;
  situation?: CustomerSituation | undefined;
  unit?: number | undefined;
}

export class CustomerFacetsGetImpl extends ApiImpl<CustomerFacetsGet> {
  constructor() {
    super(CustomerFacetsGet);
  }

  async execute(action: CustomerFacetsGet, session: ServerSession): Promise<CustomerFacetsGet.Outcome> {
    const { repo } = session;
    const day = today({ repo });
    const filters: CustomerListFilters = { search: action.search, situation: action.situation, unit: action.unit };
    // prettier-ignore
    const criteria = (f: CustomerListFilters) => new CustomerCriteria()
      .on(day)
      .unitId().eq(f.unit)
      .situation().eq(f.situation)
      .search().words(f.search);

    // prettier-ignore
    const units = (await fetchAll(repo.units, new UnitCriteria()
      .withProjection({ id: PV.i64, name: PV.str })))
      .sort((a, b) => compareValues(a.name, b.name) || a.id! - b.id!);

    // the facets side by side: the total, then each value of a filter alone under the others (on the same day)
    const situationCases = Object.fromEntries(CUSTOMER_SITUATIONS.map((situation) => [situation, new CustomerCriteria().on(day).situation().eq(situation)]));
    const unitCases = Object.fromEntries(units.map((unit) => [String(unit.id), new CustomerCriteria().on(day).unitId().eq(unit.id!)]));
    const [total, situations, perUnit] = await Promise.all([
      repo.customerList.count(criteria(filters)),
      repo.customerList.countEach(criteria({ ...filters, situation: undefined }), situationCases),
      repo.customerList.countEach(criteria({ ...filters, unit: undefined }), unitCases, 'unitId'),
    ]);

    const facets: CustomerFacets = {
      total,
      situations: CUSTOMER_SITUATIONS.map((situation) => ({ situation, count: situations[situation] ?? 0 })),
      units: units.map((unit) => ({ id: unit.id!, name: unit.name ?? '', count: perUnit[String(unit.id)] ?? 0 })),
    };
    return action.outcome({ facets });
  }
}
