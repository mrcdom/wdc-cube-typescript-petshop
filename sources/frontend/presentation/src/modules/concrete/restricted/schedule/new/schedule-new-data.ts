/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Access of the new booking to the API: the customer search, the load of what is missing (catalog, customer and pets,
 * free times) and saving. No state and no scope: returns values, and the presenter decides.
 */
import { ApiError, type Service } from '../../../../../domain/index';
import { apiSession } from '../../../../../infra/index';
import { CustomerGet, CustomerPetQuery, CustomerQuery, FreeSlotQuery, ServiceCategoryQuery, ServiceQuery, VisitCreate } from 'petshop-shared-api';
import type { CustomerHit, FreeSlot, NewVisit, PetHit, ServiceCategory } from '../schedule-query';

/** Services and categories. */
export interface NewVisitCatalog {
  services: Service[];
  categories: ServiceCategory[];
}

/** What to fetch in a load (only what is missing). */
export interface NewVisitNeeds {
  catalog: boolean;
  /** Customer (and their pets) to fetch. */
  customer: number | undefined;
  /** Times to fetch, with the signature that identifies them. */
  slots: { signature: string; unitId: number; date: string; services: number[] } | undefined;
}

/** What a load brings (only what was missing). */
export interface NewVisitFetched {
  catalog?: NewVisitCatalog;
  customer?: { id: number; info: CustomerHit | undefined; pets: PetHit[] };
  slots?: { signature: string; list: FreeSlot[] };
}

export class ScheduleNewData {
  /** Up to 25 customers by name, document or phone, by name. */
  async searchCustomers(search: string): Promise<CustomerHit[]> {
    return (
      await new CustomerQuery()
        .search(search)
        .size(25)
        .sort([{ field: 'name', desc: false }])
        .run(apiSession())
    ).page.items;
  }

  /** Fetches what is missing in parallel; a nonexistent customer comes without `info`, pets that fail come empty. */
  async fetch(need: NewVisitNeeds): Promise<NewVisitFetched> {
    const customer = need.customer;
    const slotsFor = need.slots;
    const [catalog, info, pets, slots] = await Promise.all([
      need.catalog
        ? Promise.all([new ServiceQuery().run(apiSession()).then((o) => o.services), new ServiceCategoryQuery().run(apiSession()).then((o) => o.categories)])
        : undefined,
      customer !== undefined
        ? new CustomerGet()
            .id(customer)
            .run(apiSession())
            .then((o): CustomerHit => o.customer)
            .catch((caught: unknown) => (caught instanceof ApiError && caught.status === 404 ? undefined : Promise.reject(caught)))
        : undefined,
      customer !== undefined
        ? new CustomerPetQuery()
            .id(customer)
            .run(apiSession())
            .then((o): PetHit[] => o.pets)
            .catch(() => [] as PetHit[])
        : undefined,
      slotsFor
        ? new FreeSlotQuery()
            .unit(slotsFor.unitId)
            .date(slotsFor.date)
            .services(slotsFor.services)
            .run(apiSession())
            .then((o) => o.slots)
        : undefined,
    ]);
    return {
      ...(catalog && { catalog: { services: catalog[0], categories: catalog[1] } }),
      ...(customer !== undefined && { customer: { id: customer, info, pets: pets ?? [] } }),
      ...(slots && slotsFor && { slots: { signature: slotsFor.signature, list: slots } }),
    };
  }

  /** Grava o agendamento. */
  async create(fields: NewVisit): Promise<void> {
    await new VisitCreate().fields(fields).run(apiSession());
  }
}
