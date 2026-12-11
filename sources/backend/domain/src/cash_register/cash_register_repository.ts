/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { ProjectionValues, type Repository } from 'wdc-framework-domain';
import { fetchByKey } from '../repository_defaults';
import type { CashRegister } from './cash_register';
import { CashRegisterCriteria } from './cash_register_criteria';

const PV = ProjectionValues.INSTANCE;

/**
 * The CashRegister repository: the framework's `Repository` over the `CashRegister` bean (wdc-framework-domain).
 *
 * Rules of every repository of the pet shop (the framework's contract, wdc-framework-domain `Repository`):
 *
 * - `fetch` follows the `RowCap` (without `limit`, more than 1000 rows is an error); `fetchAll` (repository_defaults)
 *   pages it for the services that must scan a collection.
 * - The criteria carry the projection (`withProjection`); without one, `newProjection()`: the scalar fields and the
 *   foreign keys (`{ id }`), no lists.
 * - Without `orderBy`, by key.
 * - The movements are an owned list (`cash_movements`).
 *
 * Phase 2: the backends still serve this subject through the generic repositories (see `PetshopRepo`); the interface
 * settles the shape the subject converts to.
 */
export interface CashRegisterRepository extends Repository<CashRegister, CashRegisterCriteria, number> {}

/** The defaults of `CashRegisterRepository` (the Java interface's default methods): the implementations delegate to them. */
export const CashRegisterRepository = {
  /** The scalar fields and the foreign keys. */
  newProjection(): CashRegister {
    return { id: PV.i64, unit: { id: PV.i64 }, date: PV.str, opening: PV.i32, closing: PV.i32, difference: PV.i32 };
  },

  /** By key, with the projection (`null`: `newProjection()`); `null` when there is no row. */
  fetchById(repository: CashRegisterRepository, id: number | null | undefined, projection?: CashRegister | null): Promise<CashRegister | null> {
    if (id == null) return Promise.resolve(null);
    return fetchByKey(repository, new CashRegisterCriteria().cashId().eq(id), projection);
  },
} as const;
