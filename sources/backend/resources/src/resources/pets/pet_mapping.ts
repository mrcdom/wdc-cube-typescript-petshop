/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Common reads and mappings of the `pets` subject, used by more than one Resource (also by the customer deletion):
 * finding the pet (404), reading the record fields (422 with the usual messages), a customer's pets, the offspring,
 * the vaccines and the deletion with what goes along. What belongs to a single action stays in its Resource.
 */
import { PetErrors, SIZES, type Pet, type Vaccine as VaccineDto } from 'petshop-shared-api';
import { fetchAll, MedicalNoteCriteria, PetCriteria, VaccineCriteria, VaccineOrderBy, type Pet as PetBean, type Vaccine } from 'petshop-backend-domain';
import { ProjectionValues } from 'wdc-framework-domain';
import { badRequest, invalid } from '../../http';
import type { Caller } from '../../rest/params';
import { BAD_JSON, fail } from '../../rest/resource';
import { bool, int, ints, isoDate, oneOf, str } from '../../validate';
import { petRecordProjection } from '../shared-data';

type Repo = Pick<Caller, 'repo'>;

const PV = ProjectionValues.INSTANCE;

/** The pet, with the projection (default: the API record's fields); otherwise, 404. */
export async function findPet(caller: Repo, id: number, projection: PetBean = petRecordProjection()): Promise<PetBean> {
  // prettier-ignore
  const pet = await caller.repo.pets.fetchById(id, projection);
  if (!pet) throw fail(PetErrors.NotFound, 'notFound.pet');
  return pet;
}

/** The body as a JSON list; otherwise, 400 (`request.badJson` if malformed or empty, `request.notList` for another value). */
export function listBody(body: unknown): unknown[] {
  if (body === undefined || body === BAD_JSON) throw badRequest('request.badJson');
  if (!Array.isArray(body)) throw badRequest('request.notList');
  return body;
}

/** Maps sequentially (in parallel, each row's `memo` would recompute at the same time). */
export async function all<T, R>(items: readonly T[], f: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = [];
  for (const item of items) out.push(await f(item));
  return out;
}

/** The offspring of a pet (it is the father or the mother), in table order, with the projection (default: the keys). */
// prettier-ignore
export const childrenOf = (caller: Repo, petId: number, projection: PetBean = { id: PV.i64, father: { id: PV.i64 }, mother: { id: PV.i64 } }) =>
  fetchAll(caller.repo.pets, new PetCriteria()
    .withAnyOf(new PetCriteria().fatherId().eq(petId), new PetCriteria().motherId().eq(petId))
    .withProjection(projection));

/** The ids of the customer's pets, in table order. */
export async function petIdsOf(caller: Repo, customerId: number): Promise<number[]> {
  // prettier-ignore
  const pets = await fetchAll(caller.repo.pets, new PetCriteria()
    .customerId().eq(customerId)
    .withProjection({ id: PV.i64 }));
  return pets.map((p) => p.id!);
}

/** The vaccine of the API from a bean. */
export function vaccineOf(vaccine: Vaccine): VaccineDto {
  return {
    id: vaccine.id!,
    petId: vaccine.pet?.id ?? 0,
    name: vaccine.name ?? '',
    date: vaccine.date ?? '',
    batch: vaccine.batch ?? '',
    next: vaccine.next ?? null,
  };
}

/** The pet's vaccines, most recent first (the repository's ordering). */
export async function vaccinesOf(caller: Repo, petId: number): Promise<VaccineDto[]> {
  // prettier-ignore
  const vaccines = await fetchAll(caller.repo.vaccines, new VaccineCriteria()
    .petId().eq(petId)
    .withOrderBy(VaccineOrderBy.MOST_RECENT_FIRST));
  return vaccines.map(vaccineOf);
}

/** Deletes the pet with its vaccines and medical notes (the weighings and photos go with it); the offspring lose their father or mother. */
export async function removePet(caller: Repo, petId: number): Promise<void> {
  const { repo } = caller;
  await repo.vaccines.delete(new VaccineCriteria().petId().eq(petId));
  await repo.medicalNotes.delete(new MedicalNoteCriteria().petId().eq(petId));
  const parents: PetBean = { father: { id: PV.i64 }, mother: { id: PV.i64 } };
  for (const child of await childrenOf(caller, petId)) {
    const unlinked: PetBean = { id: child.id };
    unlinked.father = child.father?.id === petId ? {} : child.father;
    unlinked.mother = child.mother?.id === petId ? {} : child.mother;
    await repo.pets.update(unlinked, child, parents);
  }
  await repo.pets.delete(new PetCriteria().petId().eq(petId));
}

async function readParent(
  caller: Repo,
  body: Record<string, unknown>,
  field: 'fatherId' | 'motherId',
  speciesId: string,
  current?: Pet,
): Promise<number | null> {
  if (body[field] === undefined) return current?.[field] ?? null;
  if (body[field] === null) return null;
  const id = int(body, field, { label: field === 'fatherId' ? 'father' : 'mother' });
  // prettier-ignore
  const parent = await caller.repo.pets.fetchById(id, { id: PV.i64, species: { id: PV.str }, sex: 'M' });
  const sex = field === 'fatherId' ? 'M' : 'F';
  if (!parent || parent.id === current?.id || parent.species?.id !== speciesId || parent.sex !== sex) {
    throw invalid('customers.parentInvalid', { parent: field === 'fatherId' ? 'father' : 'mother', sex });
  }
  return id;
}

/** Validates the pet fields (the API record); with `current`, absent ones stay as they are. */
export async function readPet(caller: Repo, body: Record<string, unknown>, current?: Pet): Promise<Omit<Pet, 'id'>> {
  const { repo: data } = caller;
  const partial = current !== undefined;
  const customerId = int(body, 'customerId', { label: 'customer', required: !partial }) ?? current!.customerId;
  // prettier-ignore
  if (!(await data.customers.fetchById(customerId, { id: PV.i64 }))) throw invalid('customers.customerMissing');
  const name = str(body, 'name', { label: 'name', max: 40, required: !partial }) ?? current!.name;
  const speciesId = str(body, 'speciesId', { label: 'species', required: !partial }) ?? current!.speciesId;
  // prettier-ignore
  if (!(await data.species.fetchById(speciesId, { id: PV.str }))) throw invalid('customers.speciesMissing');
  let breedId = current?.breedId ?? null;
  if (body['breedId'] !== undefined) breedId = body['breedId'] === null ? null : int(body, 'breedId', { label: 'breed' });
  // prettier-ignore
  if (breedId !== null && (await data.breeds.fetchById(breedId, { id: PV.i64, species: { id: PV.str } }))?.species?.id !== speciesId) {

    throw invalid('customers.breedSpecies');
  }
  const size = oneOf(body, 'size', SIZES, { label: 'size', required: !partial }) ?? current!.size;
  const sex = oneOf(body, 'sex', ['M', 'F'] as const, { label: 'sex', required: !partial }) ?? current!.sex;
  const coat = str(body, 'coat', { label: 'coat', required: false, max: 40 }) ?? current?.coat ?? '';
  let birth = current?.birth ?? null;
  if (body['birth'] !== undefined) birth = body['birth'] === null ? null : isoDate(body, 'birth', { label: 'birth' });
  if (birth && birth > data.context.now().slice(0, 10)) throw invalid('customers.birthFuture');
  const neutered = bool(body, 'neutered', { label: 'neutered', required: false }) ?? current?.neutered ?? false;
  const allergies = str(body, 'allergies', { label: 'allergies', required: false, max: 200 }) ?? current?.allergies ?? '';
  let weights = current?.weights ?? [];
  if (body['weights'] !== undefined) {
    if (!Array.isArray(body['weights'])) throw invalid('customers.weightsList');
    weights = body['weights']
      .map((w: unknown) => {
        const o = (typeof w === 'object' && w !== null ? w : {}) as Record<string, unknown>;
        return { date: isoDate(o, 'date', { label: 'weighingDate' }), grams: int(o, 'grams', { label: 'weightGrams', min: 1, max: 200_000 }) };
      })
      .sort((a, b) => a.date.localeCompare(b.date));
  }
  let photoIds = current?.photoIds ?? [];
  if (body['photoIds'] !== undefined) {
    photoIds = ints(body, 'photoIds', { label: 'photos' });
    if (photoIds.some((id) => !current?.photoIds.includes(id))) throw invalid('customers.photos');
  }
  let mainPhotoId = current?.mainPhotoId ?? null;
  if (body['mainPhotoId'] !== undefined) mainPhotoId = body['mainPhotoId'] === null ? null : int(body, 'mainPhotoId', { label: 'mainPhoto' });
  if (mainPhotoId !== null && !photoIds.includes(mainPhotoId)) mainPhotoId = null;
  const fatherId = await readParent(caller, body, 'fatherId', speciesId, current);
  const motherId = await readParent(caller, body, 'motherId', speciesId, current);
  return { customerId, name, speciesId, breedId, size, sex, coat, birth, neutered, weights, photoIds, mainPhotoId, fatherId, motherId, allergies };
}
