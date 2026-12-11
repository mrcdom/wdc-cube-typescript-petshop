/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { ProjectionValues, type Repository } from 'wdc-framework-domain';
import { fetchByKey } from '../repository_defaults';
import type { Service } from './service';
import { ServiceCriteria } from './service_criteria';

const PV = ProjectionValues.INSTANCE;

/**
 * The Service repository: the framework's `Repository` over the `Service` bean (wdc-framework-domain).
 *
 * Rules of every repository of the pet shop (the framework's contract, wdc-framework-domain `Repository`):
 *
 * - `fetch` follows the `RowCap` (without `limit`, more than 1000 rows is an error); `fetchAll` (repository_defaults)
 *   pages it for the services that must scan a collection.
 * - The criteria carry the projection (`withProjection`); without one, `newProjection()`: the scalar fields and the
 *   foreign keys (`{ id }`), no lists.
 * - Without `orderBy`, by key.
 *
 * Phase 2: the backends still serve this subject through the generic repositories (see `PetshopRepo`); the interface
 * settles the shape the subject converts to.
 */
export interface ServiceRepository extends Repository<Service, ServiceCriteria, number> {}

/** The defaults of `ServiceRepository` (the Java interface's default methods): the implementations delegate to them. */
export const ServiceRepository = {
  /** The scalar fields and the foreign keys. */
  newProjection(): Service {
    return { id: PV.i64, category: PV.str, name: PV.str, minutes: PV.i32, prices: { S: 1, M: 1, L: 1, XL: 1 }, color: PV.str };
  },

  /** By key, with the projection (`null`: `newProjection()`); `null` when there is no row. */
  fetchById(repository: ServiceRepository, id: number | null | undefined, projection?: Service | null): Promise<Service | null> {
    if (id == null) return Promise.resolve(null);
    return fetchByKey(repository, new ServiceCriteria().serviceId().eq(id), projection);
  },
} as const;
