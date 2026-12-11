/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Acesso do novo agendamento à API: a busca de tutores, a carga do que falta (catálogo, tutor e pets,
 * horários livres) e a gravação. Sem estado e sem scope: devolve valores, e o presenter decide.
 */
import { ApiError, type Service } from '../../../../../domain/index';
import { apiSession } from '../../../../../infra/index';
import { CustomerGet, CustomerPetQuery, CustomerQuery, FreeSlotQuery, ServiceCategoryQuery, ServiceQuery, VisitCreate } from 'petshop-shared-api';
import type { CustomerHit, FreeSlot, NewVisit, PetHit, ServiceCategory } from '../schedule-query';

/** Serviços e categorias. */
export interface NewVisitCatalog {
  services: Service[];
  categories: ServiceCategory[];
}

/** O que buscar numa carga (só o que falta). */
export interface NewVisitNeeds {
  catalog: boolean;
  /** Tutor (e os seus pets) a buscar. */
  customer: number | undefined;
  /** Horários a buscar, com a assinatura que os identifica. */
  slots: { signature: string; unitId: number; date: string; services: number[] } | undefined;
}

/** O que uma carga traz (só o que faltava). */
export interface NewVisitFetched {
  catalog?: NewVisitCatalog;
  customer?: { id: number; info: CustomerHit | undefined; pets: PetHit[] };
  slots?: { signature: string; list: FreeSlot[] };
}

export class ScheduleNewData {
  /** Até 25 tutores pelo nome, documento ou telefone, por nome. */
  async searchCustomers(search: string): Promise<CustomerHit[]> {
    return (
      await new CustomerQuery()
        .search(search)
        .size(25)
        .sort([{ field: 'name', desc: false }])
        .run(apiSession())
    ).page.items;
  }

  /** Busca em paralelo o que falta; tutor inexistente vem sem `info`, pets que falham vêm vazios. */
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
