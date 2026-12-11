/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Customers (2,400), pets (3,600, with pedigree) and vaccines.
 */
import type { AnimalSize, Customer, Pet, Vaccine } from 'petshop-shared-api';
import { addDays, dayNumber } from 'petshop-backend-domain/util/dates';
import type { Rng } from './rng';
import { normalize } from 'petshop-backend-domain/util/text';
import { randomCpf } from './documents';
import { cepInfo } from './cep';
import type { SeedContext } from './context';
import { CEP_RANGES, FIRST_NAMES_F, FIRST_NAMES_M, LAST_NAMES, PET_NAMES_F, PET_NAMES_M } from './names';
import { BREEDS, SPECIES, SRD_GROUP, type BreedSeed } from './taxonomy';
import { columns, compose } from './text';
import { tx, type Text } from 'petshop-backend-domain';

/** Counts for the medium scale. */
export const CUSTOMER_COUNT = 2400;
export const PET_COUNT = 3600;

const UNIT_SHARE: readonly (readonly [number, number])[] = [
  [1, 40],
  [2, 18],
  [3, 22],
  [4, 20],
];

function phone(rng: Rng, ddd: string, mobile: boolean): string {
  return mobile ? `${ddd}9${rng.int(6, 9)}${rng.digits(7)}` : `${ddd}3${rng.digits(7)}`;
}

/** Generates the customers. */
export function generateCustomers(ctx: SeedContext): Customer[] {
  const rng = ctx.rng('tutores');
  const cpfs = new Set<string>();
  const customers: Customer[] = [];
  const byUnit = new Map<number, number[]>();
  for (let id = 1; id <= CUSTOMER_COUNT; id++) {
    const female = rng.chance(0.58);
    const first = rng.pick(female ? FIRST_NAMES_F : FIRST_NAMES_M);
    const last = rng.pick(LAST_NAMES);
    const middle = rng.chance(0.45) ? ` ${rng.pick(LAST_NAMES)}` : '';
    const unitId = rng.weighted(UNIT_SHARE);
    const range = CEP_RANGES[unitId]!;
    let cpf = randomCpf(rng);
    while (cpfs.has(cpf)) cpf = randomCpf(rng);
    cpfs.add(cpf);
    const cep = `${String(rng.int(range.from, range.to)).padStart(5, '0')}${rng.digits(3)}`;
    const info = cepInfo(cep)!;
    const phones = [phone(rng, range.ddd, true)];
    if (rng.chance(0.3)) phones.push(phone(rng, range.ddd, rng.chance(0.4)));
    const peers = byUnit.get(unitId) ?? [];
    const slug = (text: string) => normalize(text).replace(/[^a-z]/g, '');
    customers.push({
      id,
      name: `${first}${middle} ${last}`,
      cpf,
      phones,
      email: `${slug(first)}.${slug(last)}${id}@petmail.example`,
      cep,
      address: `${info.street}, ${rng.int(10, 3999)}${rng.chance(0.3) ? `, apto ${rng.int(11, 184)}` : ''} — ${info.district}`,
      referredBy: peers.length > 20 && rng.chance(0.12) ? rng.pick(peers) : null,
      marketing: rng.chance(0.62),
      balance: 0,
      // created in order: the highest id is the most recent
      createdAt:
        addDays(ctx.anchor, -Math.round(1100 * (1 - id / CUSTOMER_COUNT) ** 1.3) - rng.int(0, 3)) +
        `T${String(rng.int(8, 17)).padStart(2, '0')}:${String(rng.int(0, 59)).padStart(2, '0')}`,
      unitId,
    });
    peers.push(id);
    byUnit.set(unitId, peers);
  }
  return customers;
}

const ALLERGIES: readonly Text[] = [
  tx('Chicken', 'Frango', 'Pollo'),
  tx('Flea bites', 'Picada de pulga', 'Morso di pulce'),
  tx('Scented shampoo', 'Shampoo com perfume', 'Shampoo profumato'),
  tx('Metamizole', 'Dipirona', 'Metamizolo'),
  tx('Food colouring', 'Corantes', 'Coloranti'),
  tx('Grasses', 'Gramíneas', 'Graminacee'),
  tx('Dust mites', 'Ácaros', 'Acari'),
  tx('Penicillin', 'Penicilina', 'Penicillina'),
];

/** The drawn allergies, as text per language. */
const allergies = (list: readonly Text[]): Text => compose((l) => list.map((a) => a[l]).join(', '));

/** Typical weight in grams by species and size. */
function typicalWeight(speciesId: string, size: AnimalSize, breed: BreedSeed | undefined): number {
  if (speciesId === 'dog') return { S: 5500, M: 14000, L: 30000, XL: 52000 }[size];
  if (speciesId === 'cat') return size === 'M' ? 6500 : 4300;
  if (speciesId === 'bird') return breed?.name.pt === 'Cacatua' ? 600 : breed?.group.pt === 'Outras' ? 400 : 90;
  if (speciesId === 'rodent') return breed?.group.pt === 'Lagomorfos' ? 2000 : breed?.name.pt === 'Chinchila' ? 600 : breed?.name.pt === 'Furão' ? 1200 : 150;
  if (speciesId === 'reptile') return size === 'M' ? 4000 : 700;
  return 15;
}

const AGE_DAYS: Record<string, [number, number]> = {
  dog: [70, 5000],
  cat: [70, 5500],
  bird: [120, 3000],
  rodent: [60, 1300],
  reptile: [200, 6000],
  fish: [60, 900],
};

/** Generates the pets (ids in birth order: parents come before their offspring). */
export function generatePets(ctx: SeedContext, customers: readonly Customer[]): Pet[] {
  const rng = ctx.rng('pets');
  const owners: number[] = customers.map((c) => c.id);
  for (let i = customers.length; i < PET_COUNT; i++) owners.push(rng.pick(customers).id);
  const shares = SPECIES.map((s) => [s.id, s.share] as const);
  const breedsOf = new Map<string, BreedSeed[]>();
  for (const breed of BREEDS) breedsOf.set(breed.speciesId, [...(breedsOf.get(breed.speciesId) ?? []), breed]);
  type Draft = Omit<Pet, 'id'> & { order: number };
  const drafts: Draft[] = owners.map((customerId, order) => {
    const speciesId = rng.weighted(shares);
    const species = SPECIES.find((s) => s.id === speciesId)!;
    const breeds = breedsOf.get(speciesId)!;
    // mixed breed (SRD) is common among dogs and cats
    const srd = (speciesId === 'dog' || speciesId === 'cat') && rng.chance(speciesId === 'dog' ? 0.28 : 0.55);
    const breed = srd ? rng.pick(breeds.filter((b) => b.group === SRD_GROUP)) : rng.pick(breeds.filter((b) => b.group !== SRD_GROUP));
    const sex = rng.chance(0.5) ? 'M' : 'F';
    const [minAge, maxAge] = AGE_DAYS[speciesId]!;
    const ageDays = Math.round(minAge + (maxAge - minAge) * rng.next() ** 1.6);
    const birth = addDays(ctx.anchor, -ageDays);
    const size = breed.size;
    const adult = typicalWeight(speciesId, size, breed) * (0.8 + rng.next() * 0.4);
    const weights: Pet['weights'] = [];
    const count = rng.int(1, 5);
    for (let i = count - 1; i >= 0; i--) {
      const back = i * rng.int(30, 75) + rng.int(0, 20);
      if (back > ageDays - 30) continue;
      const age = ageDays - back;
      const growth = Math.min(1, 0.25 + age / (speciesId === 'dog' && (size === 'L' || size === 'XL') ? 540 : 365));
      weights.push({ date: addDays(ctx.anchor, -back), grams: Math.max(5, Math.round((adult * growth * (0.97 + rng.next() * 0.06)) / 10) * 10) });
    }
    return {
      order,
      customerId,
      name: rng.pick(sex === 'M' ? PET_NAMES_M : PET_NAMES_F),
      speciesId,
      breedId: breed.id,
      size,
      sex,
      ...columns('coat', rng.pick(species.coats)),
      birth,
      neutered: rng.chance(speciesId === 'dog' ? 0.55 : speciesId === 'cat' ? 0.75 : 0.05),
      weights,
      photoIds: [],
      mainPhotoId: null,
      fatherId: null,
      motherId: null,
      ...columns('allergies', allergies(rng.chance(0.08) ? rng.sample(ALLERGIES, rng.int(1, 2)) : [])),
    };
  });
  drafts.sort((a, b) => dayNumber(a.birth!) - dayNumber(b.birth!) || a.order - b.order);

  // pedigree: purebred parents, from the same stock (already generated), at least 1 year older
  const byBreed = new Map<number, Pet[]>();
  const pets: Pet[] = drafts.map(({ order: _order, ...draft }, index) => {
    const pet: Pet = { ...draft, id: index + 1 };
    const pool = byBreed.get(pet.breedId!) ?? [];
    const breed = BREEDS[pet.breedId! - 1]!;
    if ((pet.speciesId === 'dog' || pet.speciesId === 'cat') && breed.group !== SRD_GROUP && rng.chance(0.35)) {
      const limit = dayNumber(pet.birth!) - 365;
      const older = pool.filter((p) => dayNumber(p.birth!) <= limit && dayNumber(p.birth!) >= limit - 3000);
      const fathers = older.filter((p) => p.sex === 'M');
      const mothers = older.filter((p) => p.sex === 'F');
      if (fathers.length) pet.fatherId = rng.pick(fathers).id;
      if (mothers.length) pet.motherId = rng.pick(mothers).id;
    }
    pool.push(pet);
    byBreed.set(pet.breedId!, pool);
    return pet;
  });
  return pets;
}

const RABIES = tx('Rabies', 'Antirrábica', 'Antirabbica');
const VACCINES: Record<string, readonly (readonly [Text, number])[]> = {
  dog: [
    [tx('Canine distemper (V10)', 'V10 (polivalente)', 'Cimurro e polivalente (V10)'), 0.85],
    [RABIES, 0.8],
    [tx('Kennel cough', 'Gripe canina', 'Tosse dei canili'), 0.4],
    [tx('Giardia', 'Giárdia', 'Giardia'), 0.25],
  ],
  cat: [
    [tx('Feline panleukopenia (FVRCP)', 'V5 (polivalente felina)', 'Trivalente felina (V5)'), 0.8],
    [RABIES, 0.7],
    [tx('FeLV', 'FeLV', 'FeLV'), 0.35],
  ],
};

/** Generates the vaccines of dogs and cats (last year). */
export function generateVaccines(ctx: SeedContext, pets: readonly Pet[]): Vaccine[] {
  const rng = ctx.rng('vacinas');
  const vaccines: Vaccine[] = [];
  const anchorDay = dayNumber(ctx.anchor);
  for (const pet of pets) {
    const list = VACCINES[pet.speciesId];
    if (!list) continue;
    const earliest = Math.max(anchorDay - 360, dayNumber(pet.birth!) + 60);
    if (earliest >= anchorDay) continue;
    for (const [name, p] of list) {
      if (!rng.chance(p)) continue;
      const date = addDays(ctx.anchor, -(anchorDay - earliest) + rng.int(0, anchorDay - earliest));
      vaccines.push({ id: vaccines.length + 1, petId: pet.id, ...columns('name', name), date, batch: `L${rng.digits(6)}`, next: addDays(date, 365) });
    }
  }
  return vaccines;
}
