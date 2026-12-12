/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The service as the API sees it: the projection the resources fetch with, the bean → DTO conversion and back (for
 * the writes), and the services every report joins by id (the catalog has a few dozen).
 */
import type { Service as ServiceDto } from 'petshop-shared-api';
import { fetchAll, Service, ServiceCriteria, type PetshopRepo } from 'petshop-backend-domain';
import { ProjectionValues } from 'wdc-persistence-domain';

const PV = ProjectionValues.INSTANCE;

/** The record's fields: what the API's `Service` has. */
// prettier-ignore
export function serviceProjection(): Service {
  return {
    id:       PV.i64,
    category: PV.str,
    name:     PV.str,
    minutes:  PV.i32,
    prices:   { S: 1, M: 1, L: 1, XL: 1 },
    color:    PV.str,
  };
};

/** The API's service of a bean (fetched with `serviceProjection`). */
export function serviceOf(service: Service): ServiceDto {
  return {
    id: service.id!,
    category: service.category ?? '',
    name: service.name ?? '',
    minutes: service.minutes ?? 0,
    prices: service.prices ?? { S: 0, M: 0, L: 0, XL: 0 },
    color: service.color ?? '',
  };
}

/** A service bean from the API's record (for the writes). */
export function serviceBeanOf(service: Omit<ServiceDto, 'id'> & { id?: number }): Service {
  const bean = new Service();
  if (service.id !== undefined) bean.id = service.id;
  bean.category = service.category;
  bean.name = service.name;
  bean.minutes = service.minutes;
  bean.prices = service.prices;
  bean.color = service.color;
  return bean;
}

/** The services (the API's) that match, in key order (every one, page by page: an internal read). */
export async function serviceList(repo: PetshopRepo, criteria: ServiceCriteria = new ServiceCriteria()): Promise<ServiceDto[]> {
  // prettier-ignore
  const services = await fetchAll(repo.services, criteria
    .withProjection(serviceProjection()));
  return services.map(serviceOf);
}

/** A service (the API's), or `null`. */
export async function serviceById(repo: PetshopRepo, id: number): Promise<ServiceDto | null> {
  // prettier-ignore
  const service = await repo.services.fetchById(id, serviceProjection());

  return service ? serviceOf(service) : null;
}
