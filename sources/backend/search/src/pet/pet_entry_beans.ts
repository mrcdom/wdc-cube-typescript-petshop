/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * A `Pet` projection as the documents' (`PetEntry`) and a document read as the `Pet` bean, as the SQL repository reads
 * it: the customer, the species and the breed as nested beans (`{ id }`, with the name when asked for).
 */
import { Pet, PetRepository } from 'petshop-backend-domain';
import { InvalidRequestException, ProjectionValues } from 'wdc-persistence-domain';
import type { PetEntry } from './pet_entry';

const PV = ProjectionValues.INSTANCE;

/** What the list's projection may ask for: the document holds what the list searches and orders by. */
const ASKABLE = new Set(['id', 'name', 'size', 'sex', 'birth', 'customer', 'species', 'breed']);

/** Whether the projection asks for a field (`null`: `PetRepository.newProjection()`, refused: it asks for more). */
function asks(projection: Pet, name: keyof Pet): boolean {
  return projection[name] !== undefined;
}

/** The documents' projection of a `Pet` projection (the key always); a field the documents do not hold is refused. */
export function petEntryProjection(projection: Pet | null | undefined): PetEntry {
  const p = projection ?? PetRepository.newProjection();
  for (const name of Object.keys(p)) {
    if (!ASKABLE.has(name) && p[name as keyof Pet] !== undefined) throw new InvalidRequestException(`the pet list does not read ${name}`);
  }
  for (const relation of ['customer', 'species', 'breed'] as const) {
    for (const name of Object.keys(p[relation] ?? {})) {
      if (name !== 'id' && name !== 'name') throw new InvalidRequestException(`the pet list does not read ${relation}.${name}`);
    }
  }
  const out: PetEntry = { id: PV.i64 };
  if (asks(p, 'name')) out.name = PV.str;
  if (asks(p, 'size')) out.size = 'M';
  if (asks(p, 'sex')) out.sex = 'M';
  if (asks(p, 'birth')) out.birth = PV.str;
  if (asks(p, 'customer')) out.customerId = PV.i64;
  if (p.customer?.name !== undefined) out.customerName = PV.str;
  if (asks(p, 'species')) out.speciesId = PV.str;
  if (p.species?.name !== undefined) out.speciesName = PV.str;
  if (asks(p, 'breed')) out.breedId = PV.i64;
  if (p.breed?.name !== undefined) out.breedName = PV.str;
  return out;
}

/** The bean of a document read with `petEntryProjection(projection)`. */
export function petOfEntry(entry: PetEntry, projection: Pet | null | undefined): Pet {
  const p = projection ?? PetRepository.newProjection();
  const pet = new Pet();
  pet.id = entry.id!;
  if (entry.name !== undefined) pet.name = entry.name;
  if (entry.size !== undefined) pet.size = entry.size;
  if (entry.sex !== undefined) pet.sex = entry.sex;
  if (entry.birth !== undefined) pet.birth = entry.birth;
  const named = <K extends string | number>(id: K | undefined, name: string | undefined, asked: boolean) =>
    id === undefined ? undefined : { id, ...(asked && { name: name ?? '' }) };
  if (asks(p, 'customer')) {
    const customer = named(entry.customerId, entry.customerName, p.customer?.name !== undefined);
    if (customer) pet.customer = customer;
  }
  if (asks(p, 'species')) {
    const species = named(entry.speciesId, entry.speciesName, p.species?.name !== undefined);
    if (species) pet.species = species;
  }
  if (asks(p, 'breed')) {
    const breed = named(entry.breedId, entry.breedName, p.breed?.name !== undefined);
    if (breed) pet.breed = breed;
  }
  return pet;
}
