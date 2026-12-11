/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The unit as the API sees it (bean → DTO) and the units every listing joins by id (the chain has a handful).
 */
import type { Unit as UnitDto } from 'petshop-shared-api';
import { fetchAll, UnitCriteria, type PetshopRepo, type Unit } from 'petshop-backend-domain';

/** The API's unit of a bean (fetched with the default projection). */
export function unitOf(unit: Unit): UnitDto {
  return {
    id: unit.id!,
    name: unit.name ?? '',
    city: unit.city ?? '',
    state: unit.state ?? '',
    lat: unit.lat ?? 0,
    long: unit.long ?? 0,
    hours: unit.hours ?? [],
    holidays: unit.holidays ?? [],
    monthlyGoal: unit.monthlyGoal ?? 0,
  };
}

/** Every unit (the API's), by id. */
export async function unitsById(repo: PetshopRepo): Promise<Map<number, UnitDto>> {
  // prettier-ignore
  const units = await fetchAll(repo.units, new UnitCriteria());
  return new Map(units.map((u) => [u.id!, unitOf(u)]));
}

/** A unit (the API's), or `null`. */
export async function unitById(repo: PetshopRepo, id: number): Promise<UnitDto | null> {
  // prettier-ignore
  const unit = await repo.units.fetchById(id);

  return unit ? unitOf(unit) : null;
}
