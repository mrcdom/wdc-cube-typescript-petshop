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
 * One count each: a few values, which every engine answers.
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

    // the facets side by side: each one a count of its own
    const count = (f: CustomerListFilters) => repo.customerList.count(criteria(f));
    const [total, situations, perUnit] = await Promise.all([
      count(filters),
      Promise.all(CUSTOMER_SITUATIONS.map((situation) => count({ ...filters, situation }))),
      Promise.all(units.map((unit) => count({ ...filters, unit: unit.id! }))),
    ]);

    const facets: CustomerFacets = {
      total,
      situations: CUSTOMER_SITUATIONS.map((situation, i) => ({ situation, count: situations[i]! })),
      units: units.map((unit, i) => ({ id: unit.id!, name: unit.name ?? '', count: perUnit[i]! })),
    };
    return action.outcome({ facets });
  }
}
