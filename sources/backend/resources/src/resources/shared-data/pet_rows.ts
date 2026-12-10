/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Linhas de pet e o endereço da foto.
 */
import type { Pet, PetRow } from 'petshop-shared-api';
import { BreedCriteria, CustomerCriteria, SpeciesCriteria } from 'petshop-backend-domain';
import type { PetshopData } from 'petshop-backend-domain';

/**
 * Linhas de pet em lote (listagens): tutores, espécies e raças lidos uma vez, em vez de até três leituras por pet.
 * Mesmo resultado de `petRow`.
 */
export async function petRows(data: PetshopData, pets: readonly Pet[]): Promise<PetRow[]> {
  if (pets.length === 0) return [];
  const customerIds = [...new Set(pets.map((p) => p.customerId))];
  // poucos pets (os de um tutor): leitura por id; muitos: a tabela inteira de uma vez
  const customers =
    customerIds.length <= 20
      ? (await Promise.all(customerIds.map((id) => data.customers.fetchById(id)))).filter((c) => c !== null)
      : await data.customers.list(new CustomerCriteria());
  const [species, breeds] = await Promise.all([data.species.list(new SpeciesCriteria()), data.breeds.list(new BreedCriteria())]);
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

/** Endereço da foto principal (enviada) ou do retrato gerado. */
export function petPhotoUrl(pet: Pet): string {
  return pet.mainPhotoId ? `arquivos/${pet.mainPhotoId}` : `img/pet/${pet.id}.svg`;
}

/** Linha de pet. */
export async function petRow(data: PetshopData, pet: Pet): Promise<PetRow> {
  return {
    ...pet,
    customerName: (await data.customers.fetchById(pet.customerId))?.name ?? '',
    speciesName: (await data.species.fetchById(pet.speciesId))?.name ?? '',
    breedName: pet.breedId ? ((await data.breeds.fetchById(pet.breedId))?.name ?? '') : '',
    photoUrl: petPhotoUrl(pet),
  };
}
