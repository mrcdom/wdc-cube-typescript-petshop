/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Common reads and mappings of the `pets` subject, used by more than one Resource (also by the customer deletion):
 * finding the pet (404), reading the record fields (422 with the usual messages), a customer's pets, the offspring,
 * the vaccines and the deletion with what goes along. What belongs to a single action stays in its Resource.
 */
import { PetErrors, SIZES, type Pet } from 'petshop-shared-api';
import { MedicalNoteCriteria, PetCriteria, VaccineCriteria } from 'petshop-backend-domain';
import { badRequest, invalid } from '../../http';
import type { Caller } from '../../rest/params';
import { BAD_JSON, fail } from '../../rest/resource';
import { bool, int, ints, isoDate, oneOf, str } from '../../validate';

type Repo = Pick<Caller, 'repo'>;

/** The pet; otherwise, 404. */
export async function findPet(caller: Repo, id: number): Promise<Pet> {
  const pet = await caller.repo.pets.fetchById(id);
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

/** The pet's offspring (it is the father or the mother), in table order. */
export const childrenOf = (caller: Repo, petId: number) =>
  caller.repo.pets.list(new PetCriteria().withAnyOf(new PetCriteria().fatherId().eq(petId), new PetCriteria().motherId().eq(petId)));

/** The customer's pets. */
export const petsOf = (caller: Repo, customerId: number) => caller.repo.pets.list(new PetCriteria().customerId().eq(customerId));

/** The pet's vaccines, most recent first. */
export const vaccinesOf = async (caller: Repo, petId: number) =>
  (await caller.repo.vaccines.list(new VaccineCriteria().petId().eq(petId))).sort((a, b) => b.date.localeCompare(a.date));

/** Deletes the pet with its vaccines and medical notes; the offspring lose their father or mother. */
export async function removePet(caller: Repo, pet: Pet): Promise<void> {
  await caller.repo.vaccines.delete(new VaccineCriteria().petId().eq(pet.id));
  await caller.repo.medicalNotes.delete(new MedicalNoteCriteria().petId().eq(pet.id));
  for (const child of await childrenOf(caller, pet.id)) {
    await caller.repo.pets.save({
      ...child,
      fatherId: child.fatherId === pet.id ? null : child.fatherId,
      motherId: child.motherId === pet.id ? null : child.motherId,
    });
  }
  await caller.repo.pets.delete(new PetCriteria().petId().eq(pet.id));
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
  const parent = await caller.repo.pets.fetchById(id);
  const sex = field === 'fatherId' ? 'M' : 'F';
  if (!parent || parent.id === current?.id || parent.speciesId !== speciesId || parent.sex !== sex) {
    throw invalid('customers.parentInvalid', { parent: field === 'fatherId' ? 'father' : 'mother', sex });
  }
  return id;
}

/** Validates the pet fields; with `current`, absent ones stay as they are. */
export async function readPet(caller: Repo, body: Record<string, unknown>, current?: Pet): Promise<Omit<Pet, 'id'>> {
  const { repo: data } = caller;
  const partial = current !== undefined;
  const customerId = int(body, 'customerId', { label: 'customer', required: !partial }) ?? current!.customerId;
  if (!(await data.customers.fetchById(customerId))) throw invalid('customers.customerMissing');
  const name = str(body, 'name', { label: 'name', max: 40, required: !partial }) ?? current!.name;
  const speciesId = str(body, 'speciesId', { label: 'species', required: !partial }) ?? current!.speciesId;
  if (!(await data.species.fetchById(speciesId))) throw invalid('customers.speciesMissing');
  let breedId = current?.breedId ?? null;
  if (body['breedId'] !== undefined) breedId = body['breedId'] === null ? null : int(body, 'breedId', { label: 'breed' });
  if (breedId !== null && (await data.breeds.fetchById(breedId))?.speciesId !== speciesId) throw invalid('customers.breedSpecies');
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
