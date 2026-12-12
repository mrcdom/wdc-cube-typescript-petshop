/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The pet as the API sees it: the projections the resources fetch with, the bean → DTO conversion (the record, `Pet`,
 * and the list row, `PetRow`) and the photo URL. The row comes from a single query: the names of the customer, the
 * species and the breed are fields of the projection (`Pet.customer.name`...), not reads joined here.
 */
import type { Pet as PetDto, PetRow } from 'petshop-shared-api';
import { Pet, PetCriteria, fetchAll, type PetshopRepo } from 'petshop-backend-domain';
import { ProjectionValues } from 'wdc-persistence-domain';
import type { FileUrls } from '../files/file_urls';

const PV = ProjectionValues.INSTANCE;

/** The record's fields (with the weighings, the photos and the keys of the relations): what the API's `Pet` has. */
// prettier-ignore
export function petRecordProjection(): Pet {
  return {
    id:        PV.i64,
    customer:  { id: PV.i64 },
    name:      PV.str,
    species:   { id: PV.str },
    breed:     { id: PV.i64 },
    size:      'M',
    sex:       'M',
    coat:      PV.str,
    birth:     PV.str,
    neutered:  PV.bool,
    weights:   PV.singletonList({ date: PV.str, grams: PV.i32 }),
    photos:    PV.singletonList({ file: { id: PV.i64 } }),
    mainPhoto: { id: PV.i64 },
    father:    { id: PV.i64 },
    mother:    { id: PV.i64 },
    allergies: PV.str,
  };
};

/** The list row: the record plus the names of the customer, the species and the breed. */
// prettier-ignore
export function petRowProjection(): Pet {
  return {
    ...petRecordProjection(),
    customer: { id: PV.i64, name: PV.str },
    species:  { id: PV.str, name: PV.str },
    breed:    { id: PV.i64, name: PV.str },
  };
};

/** The API's record of a pet bean (fetched with `petRecordProjection`). */
export function petOf(pet: Pet): PetDto {
  return {
    id: pet.id!,
    customerId: pet.customer?.id ?? 0,
    name: pet.name ?? '',
    speciesId: pet.species?.id ?? '',
    breedId: pet.breed?.id ?? null,
    size: pet.size ?? 'M',
    sex: pet.sex ?? 'M',
    coat: pet.coat ?? '',
    birth: pet.birth ?? null,
    neutered: pet.neutered ?? false,
    weights: (pet.weights ?? []).map((w) => ({ date: w.date ?? '', grams: w.grams ?? 0 })),
    photoIds: (pet.photos ?? []).flatMap((p) => (p.file ? [p.file.id!] : [])),
    mainPhotoId: pet.mainPhoto?.id ?? null,
    fatherId: pet.father?.id ?? null,
    motherId: pet.mother?.id ?? null,
    allergies: pet.allergies ?? '',
  };
}

/** The API's row of a pet bean (fetched with `petRowProjection`), with the photos' signed addresses. */
export function petRowOf(pet: Pet, urls: FileUrls): PetRow {
  const record = petOf(pet);
  return {
    ...record,
    customerName: pet.customer?.name ?? '',
    speciesName: pet.species?.name ?? '',
    breedName: record.breedId ? (pet.breed?.name ?? '') : '',
    photoUrl: petPhotoUrl(record, urls),
    photos: record.photoIds.map((id) => urls.link(id)),
  };
}

/** A pet bean from the API's record (for the writes). */
export function petBeanOf(pet: Omit<PetDto, 'id'> & { id?: number }): Pet {
  const bean = new Pet();
  if (pet.id !== undefined) bean.id = pet.id;
  bean.customer = { id: pet.customerId };
  bean.name = pet.name;
  bean.species = { id: pet.speciesId };
  bean.breed = pet.breedId === null ? {} : { id: pet.breedId };
  bean.size = pet.size;
  bean.sex = pet.sex;
  bean.coat = pet.coat;
  if (pet.birth !== null) bean.birth = pet.birth;
  bean.neutered = pet.neutered;
  bean.weights = pet.weights.map((w) => ({ date: w.date, grams: w.grams }));
  bean.photos = pet.photoIds.map((id) => ({ file: { id } }));
  bean.mainPhoto = pet.mainPhotoId === null ? {} : { id: pet.mainPhotoId };
  bean.father = pet.fatherId === null ? {} : { id: pet.fatherId };
  bean.mother = pet.motherId === null ? {} : { id: pet.motherId };
  bean.allergies = pet.allergies;
  return bean;
}

/** Address of the main (uploaded) photo, signed, or of the generated portrait (public, a drawing). */
export function petPhotoUrl(pet: { id: number; mainPhotoId: number | null }, urls: FileUrls): string {
  return pet.mainPhotoId ? urls.url(pet.mainPhotoId) : `img/pet/${pet.id}.svg`;
}

/** The rows of the pets that match (every one, page by page: an internal read). */
export async function petRows(repo: PetshopRepo, criteria: PetCriteria, urls: FileUrls): Promise<PetRow[]> {
  // prettier-ignore
  const pets = await fetchAll(repo.pets, criteria
    .withProjection(petRowProjection()));
  return pets.map((pet) => petRowOf(pet, urls));
}

/** The rows of the pets with these ids, in the order of the ids (one query). */
export async function petRowsOf(repo: PetshopRepo, ids: readonly number[], urls: FileUrls): Promise<PetRow[]> {
  if (ids.length === 0) return [];
  // prettier-ignore
  const found = await fetchAll(repo.pets, new PetCriteria()
    .petId().in([...ids])
    .withProjection(petRowProjection()));
  const byId = new Map(found.map((p) => [p.id!, petRowOf(p, urls)]));
  return ids.flatMap((id) => byId.get(id) ?? []);
}

/** A pet's row, or `null` when there is none. */
export async function petRow(repo: PetshopRepo, id: number, urls: FileUrls): Promise<PetRow | null> {
  // prettier-ignore
  const pet = await repo.pets.fetchById(id, petRowProjection());

  return pet ? petRowOf(pet, urls) : null;
}
