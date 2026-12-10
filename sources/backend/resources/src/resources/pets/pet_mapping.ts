/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Leituras e mapeamentos comuns do assunto `pets`, usados por mais de um Resource (também pela exclusão do tutor):
 * achar o pet (404), ler os campos do cadastro (422 com as mensagens de sempre), os pets de um tutor, os filhos, as
 * vacinas e a exclusão com o que vai junto. O que é de uma ação só fica no Resource dela.
 */
import { PetErrors, SIZES, type Pet } from 'petshop-shared-api';
import { MedicalNoteCriteria, PetCriteria, VaccineCriteria } from 'petshop-backend-domain';
import { badRequest, invalid } from '../../http';
import type { Caller } from '../../rest/params';
import { BAD_JSON, fail } from '../../rest/resource';
import { bool, int, ints, isoDate, oneOf, str } from '../../validate';

type Data = Pick<Caller, 'data'>;

/** O pet; senão, 404. */
export async function findPet(caller: Data, id: number): Promise<Pet> {
  const pet = await caller.data.pets.fetchById(id);
  if (!pet) throw fail(PetErrors.NotFound, 'notFound.pet');
  return pet;
}

/** O corpo como lista JSON; senão, 400 (`request.badJson` se malformado ou vazio, `request.notList` se outro valor). */
export function listBody(body: unknown): unknown[] {
  if (body === undefined || body === BAD_JSON) throw badRequest('request.badJson');
  if (!Array.isArray(body)) throw badRequest('request.notList');
  return body;
}

/** Mapeia em sequência (em paralelo, os `memo` de cada linha recalculariam juntos). */
export async function all<T, R>(items: readonly T[], f: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = [];
  for (const item of items) out.push(await f(item));
  return out;
}

/** Filhos do pet (ele é o pai ou a mãe), na ordem da tabela. */
export const childrenOf = (caller: Data, petId: number) =>
  caller.data.pets.list(new PetCriteria().withAnyOf(new PetCriteria().fatherId().eq(petId), new PetCriteria().motherId().eq(petId)));

/** Os pets do tutor. */
export const petsOf = (caller: Data, customerId: number) => caller.data.pets.list(new PetCriteria().customerId().eq(customerId));

/** As vacinas do pet, mais recentes primeiro. */
export const vaccinesOf = async (caller: Data, petId: number) =>
  (await caller.data.vaccines.list(new VaccineCriteria().petId().eq(petId))).sort((a, b) => b.date.localeCompare(a.date));

/** Exclui o pet com as vacinas e o prontuário; os filhos perdem o pai ou a mãe. */
export async function removePet(caller: Data, pet: Pet): Promise<void> {
  await caller.data.vaccines.delete(new VaccineCriteria().petId().eq(pet.id));
  await caller.data.medicalNotes.delete(new MedicalNoteCriteria().petId().eq(pet.id));
  for (const child of await childrenOf(caller, pet.id)) {
    await caller.data.pets.save({
      ...child,
      fatherId: child.fatherId === pet.id ? null : child.fatherId,
      motherId: child.motherId === pet.id ? null : child.motherId,
    });
  }
  await caller.data.pets.delete(new PetCriteria().petId().eq(pet.id));
}

async function readParent(
  caller: Data,
  body: Record<string, unknown>,
  field: 'fatherId' | 'motherId',
  speciesId: string,
  current?: Pet,
): Promise<number | null> {
  if (body[field] === undefined) return current?.[field] ?? null;
  if (body[field] === null) return null;
  const id = int(body, field, { label: field === 'fatherId' ? 'Pai' : 'Mãe' });
  const parent = await caller.data.pets.fetchById(id);
  const sex = field === 'fatherId' ? 'M' : 'F';
  if (!parent || parent.id === current?.id || parent.speciesId !== speciesId || parent.sex !== sex) {
    throw invalid('customers.parentInvalid', { parent: field === 'fatherId' ? 'father' : 'mother', sex });
  }
  return id;
}

/** Valida os campos do pet; com `current`, os ausentes ficam como estão. */
export async function readPet(caller: Data, body: Record<string, unknown>, current?: Pet): Promise<Omit<Pet, 'id'>> {
  const { data } = caller;
  const partial = current !== undefined;
  const customerId = int(body, 'customerId', { label: 'Tutor', required: !partial }) ?? current!.customerId;
  if (!(await data.customers.fetchById(customerId))) throw invalid('customers.customerMissing');
  const name = str(body, 'name', { label: 'Nome', max: 40, required: !partial }) ?? current!.name;
  const speciesId = str(body, 'speciesId', { label: 'Espécie', required: !partial }) ?? current!.speciesId;
  if (!(await data.species.fetchById(speciesId))) throw invalid('customers.speciesMissing');
  let breedId = current?.breedId ?? null;
  if (body['breedId'] !== undefined) breedId = body['breedId'] === null ? null : int(body, 'breedId', { label: 'Raça' });
  if (breedId !== null && (await data.breeds.fetchById(breedId))?.speciesId !== speciesId) throw invalid('customers.breedSpecies');
  const size = oneOf(body, 'size', SIZES, { label: 'Porte', required: !partial }) ?? current!.size;
  const sex = oneOf(body, 'sex', ['M', 'F'] as const, { label: 'Sexo', required: !partial }) ?? current!.sex;
  const coat = str(body, 'coat', { label: 'Pelagem', required: false, max: 40 }) ?? current?.coat ?? '';
  let birth = current?.birth ?? null;
  if (body['birth'] !== undefined) birth = body['birth'] === null ? null : isoDate(body, 'birth', { label: 'Nascimento' });
  if (birth && birth > data.context.now().slice(0, 10)) throw invalid('customers.birthFuture');
  const neutered = bool(body, 'neutered', { label: 'Castrado', required: false }) ?? current?.neutered ?? false;
  const allergies = str(body, 'allergies', { label: 'Alergias', required: false, max: 200 }) ?? current?.allergies ?? '';
  let weights = current?.weights ?? [];
  if (body['weights'] !== undefined) {
    if (!Array.isArray(body['weights'])) throw invalid('customers.weightsList');
    weights = body['weights']
      .map((w: unknown) => {
        const o = (typeof w === 'object' && w !== null ? w : {}) as Record<string, unknown>;
        return { date: isoDate(o, 'date', { label: 'Data da pesagem' }), grams: int(o, 'grams', { label: 'Peso (g)', min: 1, max: 200_000 }) };
      })
      .sort((a, b) => a.date.localeCompare(b.date));
  }
  let photoIds = current?.photoIds ?? [];
  if (body['photoIds'] !== undefined) {
    photoIds = ints(body, 'photoIds', { label: 'Fotos' });
    if (photoIds.some((id) => !current?.photoIds.includes(id))) throw invalid('customers.photos');
  }
  let mainPhotoId = current?.mainPhotoId ?? null;
  if (body['mainPhotoId'] !== undefined) mainPhotoId = body['mainPhotoId'] === null ? null : int(body, 'mainPhotoId', { label: 'Foto principal' });
  if (mainPhotoId !== null && !photoIds.includes(mainPhotoId)) mainPhotoId = null;
  const fatherId = await readParent(caller, body, 'fatherId', speciesId, current);
  const motherId = await readParent(caller, body, 'motherId', speciesId, current);
  return { customerId, name, speciesId, breedId, size, sex, coat, birth, neutered, weights, photoIds, mainPhotoId, fatherId, motherId, allergies };
}
