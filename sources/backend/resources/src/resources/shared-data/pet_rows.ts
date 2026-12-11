/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Pet rows and the photo URL.
 */
import type { Pet, PetRow } from 'petshop-shared-api';
import { BreedCriteria, CustomerCriteria, SpeciesCriteria } from 'petshop-backend-domain';
import type { PetshopRepo } from 'petshop-backend-domain';

/**
 * Pet rows in bulk (listings): customers, species and breeds read once, instead of up to three reads per pet.
 * Same result as `petRow`.
 */
export async function petRows(repo: PetshopRepo, pets: readonly Pet[]): Promise<PetRow[]> {
  if (pets.length === 0) return [];
  const customerIds = [...new Set(pets.map((p) => p.customerId))];
  // few pets (one customer's): read by id; many: the whole table at once
  const customers =
    customerIds.length <= 20
      ? (await Promise.all(customerIds.map((id) => repo.customers.fetchById(id)))).filter((c) => c !== null)
      : await repo.customers.list(new CustomerCriteria());
  const [species, breeds] = await Promise.all([repo.species.list(new SpeciesCriteria()), repo.breeds.list(new BreedCriteria())]);
  const customerName = new Map(customers.map((c) => [c.id, c.name]));
  const speciesName = new Map(species.map((s) => [s.id, s.name]));
  const breedName = new Map(breeds.map((b) => [b.id, b.name]));
  return pets.map((pet) => ({
    ...pet,
    customerName: customerName.get(pet.customerId) ?? '',
    speciesName: speciesName.get(pet.speciesId) ?? '',
    breedName: pet.breedId ? (breedName.get(pet.breedId) ?? '') : '',
    photoUrl: petPhotoUrl(pet),
  }));
}

/** URL of the main (uploaded) photo or of the generated portrait. */
export function petPhotoUrl(pet: Pet): string {
  return pet.mainPhotoId ? `files/${pet.mainPhotoId}` : `img/pet/${pet.id}.svg`;
}

/** Pet row. */
export async function petRow(repo: PetshopRepo, pet: Pet): Promise<PetRow> {
  return {
    ...pet,
    customerName: (await repo.customers.fetchById(pet.customerId))?.name ?? '',
    speciesName: (await repo.species.fetchById(pet.speciesId))?.name ?? '',
    breedName: pet.breedId ? ((await repo.breeds.fetchById(pet.breedId))?.name ?? '') : '',
    photoUrl: petPhotoUrl(pet),
  };
}
