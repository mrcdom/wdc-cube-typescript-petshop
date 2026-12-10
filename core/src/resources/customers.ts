/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Tutores, pets (vacinas, prontuário, fotos, genealogia), espécies e raças — área A (fase 2).
 */
import { SIZES, type Customer, type CustomerRow, type Pet, type PedigreeNode, type PetRow, type Vaccine } from 'petshop-contract';
import { BreedCriteria, CustomerCriteria, MedicalNoteCriteria, PetCriteria, SaleCriteria, SpeciesCriteria, VaccineCriteria, VisitCriteria } from '../data/criteria';
import { conflict, created, forbidden, invalid, notFound } from '../http';
import { paginate, textFilter, type Sortable } from '../query';
import { bodyOf, idParam, listBodyOf, queryChoice, queryId, type Ctx, type Route } from '../route';
import { CUSTOMER_SITUATIONS } from '../seed/campaigns';
import { cepInfo } from '../seed/cep';
import { isValidCpf, onlyDigits, sanitizeHtml } from '../util/text';
import { bool, int, ints, isoDate, oneOf, str } from '../validate';
import { saveUploads } from './files';
import { customerRow, petPhotoUrl, petRow, saleRow, userName, visitRow } from './shared-data';

// ---------------------------------------------------------------- tutores

const CUSTOMER_SORT: Sortable<CustomerRow> = {
  id: (r) => r.id,
  name: (r) => r.name,
  cpf: (r) => r.cpf,
  createdAt: (r) => r.createdAt,
  balance: (r) => r.balance,
  petCount: (r) => r.petCount,
  unitName: (r) => r.unitName,
  situation: (r) => r.situation,
};

async function getCustomer(ctx: Ctx, id = idParam(ctx)): Promise<Customer> {
  const customer = await ctx.data.customers.fetchById(id);
  if (!customer) throw notFound('customer');
  return customer;
}

/** Valida os campos do tutor; com `current`, os ausentes ficam como estão. */
async function readCustomer(ctx: Ctx, body: Record<string, unknown>, current?: Customer): Promise<Omit<Customer, 'id' | 'createdAt' | 'balance'>> {
  const partial = current !== undefined;
  const name = str(body, 'name', { label: 'Nome', min: 3, max: 80, required: !partial }) ?? current!.name;
  let cpf = current?.cpf ?? '';
  if (body['cpf'] !== undefined || !partial) {
    cpf = onlyDigits(str(body, 'cpf', { label: 'CPF' }));
    if (!isValidCpf(cpf)) throw invalid('customers.cpfInvalid');
    const same = new CustomerCriteria().cpf().eq(cpf);
    if (current) same.customerId().ne(current.id);
    if ((await ctx.data.customers.count(same)) > 0) throw conflict('customers.cpfTaken');
  }
  let phones = current?.phones ?? [];
  if (body['phones'] !== undefined || !partial) {
    if (!Array.isArray(body['phones']) || !body['phones'].length) throw invalid('customers.phoneRequired');
    phones = body['phones'].map((p) => {
      const digits = onlyDigits(String(p));
      if (digits.length < 10 || digits.length > 11) throw invalid('customers.phoneInvalid', { phone: String(p) });
      return digits;
    });
  }
  const email = str(body, 'email', { label: 'E-mail', required: false, max: 120, pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/ }) ?? current?.email ?? '';
  let cep = current?.cep ?? '';
  if (body['cep'] !== undefined) {
    cep = onlyDigits(str(body, 'cep', { label: 'CEP', required: false }) ?? '');
    if (cep && cep.length !== 8) throw invalid('customers.cepLength');
  }
  const address = str(body, 'address', { label: 'Endereço', required: false, max: 200 }) ?? current?.address ?? '';
  let referredBy = current?.referredBy ?? null;
  if (body['referredBy'] !== undefined) {
    referredBy = body['referredBy'] === null ? null : int(body, 'referredBy', { label: 'Indicado por' });
    if (referredBy !== null && (!(await ctx.data.customers.fetchById(referredBy)) || referredBy === current?.id)) throw invalid('customers.referrerMissing');
  }
  const marketing = bool(body, 'marketing', { label: 'Aceita marketing', required: false }) ?? current?.marketing ?? false;
  const unitId = int(body, 'unitId', { label: 'Unidade', required: false }) ?? current?.unitId ?? ctx.user.unitIds[0]!;
  if (!(await ctx.data.units.fetchById(unitId))) throw invalid('customers.unitMissing');
  return { name, cpf, phones, email, cep, address, referredBy, marketing, unitId };
}

// ---------------------------------------------------------------- pets

const PET_SORT: Sortable<PetRow> = {
  id: (r) => r.id,
  name: (r) => r.name,
  customerName: (r) => r.customerName,
  speciesName: (r) => r.speciesName,
  breedName: (r) => r.breedName,
  birth: (r) => r.birth,
  size: (r) => SIZES.indexOf(r.size),
};

async function getPet(ctx: Ctx, id = idParam(ctx)): Promise<Pet> {
  const pet = await ctx.data.pets.fetchById(id);
  if (!pet) throw notFound('pet');
  return pet;
}

async function readParent(ctx: Ctx, body: Record<string, unknown>, field: 'fatherId' | 'motherId', speciesId: string, current?: Pet): Promise<number | null> {
  if (body[field] === undefined) return current?.[field] ?? null;
  if (body[field] === null) return null;
  const id = int(body, field, { label: field === 'fatherId' ? 'Pai' : 'Mãe' });
  const parent = await ctx.data.pets.fetchById(id);
  const sex = field === 'fatherId' ? 'M' : 'F';
  if (!parent || parent.id === current?.id || parent.speciesId !== speciesId || parent.sex !== sex) {
    throw invalid('customers.parentInvalid', { parent: field === 'fatherId' ? 'father' : 'mother', sex });
  }
  return id;
}

/** Valida os campos do pet; com `current`, os ausentes ficam como estão. */
async function readPet(ctx: Ctx, body: Record<string, unknown>, current?: Pet): Promise<Omit<Pet, 'id'>> {
  const partial = current !== undefined;
  const customerId = int(body, 'customerId', { label: 'Tutor', required: !partial }) ?? current!.customerId;
  if (!(await ctx.data.customers.fetchById(customerId))) throw invalid('customers.customerMissing');
  const name = str(body, 'name', { label: 'Nome', max: 40, required: !partial }) ?? current!.name;
  const speciesId = str(body, 'speciesId', { label: 'Espécie', required: !partial }) ?? current!.speciesId;
  if (!(await ctx.data.species.fetchById(speciesId))) throw invalid('customers.speciesMissing');
  let breedId = current?.breedId ?? null;
  if (body['breedId'] !== undefined) breedId = body['breedId'] === null ? null : int(body, 'breedId', { label: 'Raça' });
  if (breedId !== null && (await ctx.data.breeds.fetchById(breedId))?.speciesId !== speciesId) throw invalid('customers.breedSpecies');
  const size = oneOf(body, 'size', SIZES, { label: 'Porte', required: !partial }) ?? current!.size;
  const sex = oneOf(body, 'sex', ['M', 'F'] as const, { label: 'Sexo', required: !partial }) ?? current!.sex;
  const coat = str(body, 'coat', { label: 'Pelagem', required: false, max: 40 }) ?? current?.coat ?? '';
  let birth = current?.birth ?? null;
  if (body['birth'] !== undefined) birth = body['birth'] === null ? null : isoDate(body, 'birth', { label: 'Nascimento' });
  if (birth && birth > ctx.data.context.now().slice(0, 10)) throw invalid('customers.birthFuture');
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
  const fatherId = await readParent(ctx, body, 'fatherId', speciesId, current);
  const motherId = await readParent(ctx, body, 'motherId', speciesId, current);
  return { customerId, name, speciesId, breedId, size, sex, coat, birth, neutered, weights, photoIds, mainPhotoId, fatherId, motherId, allergies };
}

async function pedigree(ctx: Ctx, id: number | null, depth: number): Promise<PedigreeNode | null> {
  const pet = id === null ? null : await ctx.data.pets.fetchById(id);
  if (!pet) return null;
  return {
    id: pet.id,
    name: pet.name,
    sex: pet.sex,
    breedName: pet.breedId ? ((await ctx.data.breeds.fetchById(pet.breedId))?.name ?? '') : '',
    birth: pet.birth,
    photoUrl: petPhotoUrl(pet),
    father: depth > 0 ? await pedigree(ctx, pet.fatherId, depth - 1) : null,
    mother: depth > 0 ? await pedigree(ctx, pet.motherId, depth - 1) : null,
  };
}

/** Filhos do pet (ele é o pai ou a mãe), na ordem da tabela. */
const childrenOf = (ctx: Ctx, petId: number) =>
  ctx.data.pets.list(new PetCriteria().withAnyOf(new PetCriteria().fatherId().eq(petId), new PetCriteria().motherId().eq(petId)));

const petsOf = (ctx: Ctx, customerId: number) => ctx.data.pets.list(new PetCriteria().customerId().eq(customerId));

const vaccinesOf = async (ctx: Ctx, petId: number) =>
  (await ctx.data.vaccines.list(new VaccineCriteria().petId().eq(petId))).sort((a, b) => b.date.localeCompare(a.date));

const today = (ctx: Ctx) => ctx.data.context.now().slice(0, 10);

/** Mapeia em sequência (em paralelo, os `memo` de cada linha recalculariam juntos). */
async function all<T, R>(items: readonly T[], f: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = [];
  for (const item of items) out.push(await f(item));
  return out;
}

export const customerRoutes: Route[] = [
  {
    method: 'GET',
    path: '/tutores',
    async run(ctx) {
      const situation = queryChoice(ctx, 'situacao', CUSTOMER_SITUATIONS);
      const unitId = queryId(ctx, 'unidade');
      const search = textFilter<Customer>(ctx.query.get('q'), (c) => `${c.name} ${c.cpf} ${c.email} ${c.phones.join(' ')}`);
      const day = today(ctx);
      const criteria = new CustomerCriteria();
      if (unitId !== undefined) criteria.unitId().eq(unitId);
      const customers = (await ctx.data.customers.list(criteria)).filter((c) => !search || search(c));
      const rows = (await all(customers, (c) => customerRow(ctx.data, c, day))).filter((r) => !situation || r.situation === situation);
      return paginate(ctx, rows, CUSTOMER_SORT, [{ field: 'name', desc: false }]);
    },
  },
  { method: 'GET', path: '/tutores/:id', run: async (ctx) => customerRow(ctx.data, await getCustomer(ctx), today(ctx)) },
  {
    method: 'POST',
    path: '/tutores',
    profiles: ['gerente', 'recepcao', 'caixa'],
    async run(ctx) {
      const fields = await readCustomer(ctx, await bodyOf(ctx));
      const customer = await ctx.data.customers.create({ ...fields, balance: 0, createdAt: ctx.data.context.now() });
      return created(await customerRow(ctx.data, customer, today(ctx)));
    },
  },
  {
    method: 'PUT',
    path: '/tutores/:id',
    profiles: ['gerente', 'recepcao', 'caixa'],
    async run(ctx) {
      const current = await getCustomer(ctx);
      const fields = await readCustomer(ctx, await bodyOf(ctx), current);
      return customerRow(ctx.data, await ctx.data.customers.save({ ...current, ...fields }), today(ctx));
    },
  },
  {
    method: 'DELETE',
    path: '/tutores/:id',
    profiles: ['gerente', 'recepcao'],
    async run(ctx) {
      const customer = await getCustomer(ctx);
      const pets = await petsOf(ctx, customer.id);
      const visits = pets.length > 0 && (await ctx.data.visits.count(new VisitCriteria().petId().in(pets.map((p) => p.id)))) > 0;
      const sales = (await ctx.data.sales.count(new SaleCriteria().customerId().eq(customer.id))) > 0;
      if (visits || sales) throw conflict('customers.customerInUse');
      for (const pet of pets) await removePet(ctx, pet);
      await ctx.data.customers.delete(new CustomerCriteria().customerId().eq(customer.id));
      return undefined;
    },
  },
  {
    method: 'GET',
    path: '/tutores/:id/pets',
    run: async (ctx) => all(await petsOf(ctx, (await getCustomer(ctx)).id), (p) => petRow(ctx.data, p)),
  },
  {
    method: 'GET',
    path: '/tutores/:id/historico',
    async run(ctx) {
      const customer = await getCustomer(ctx);
      const perPet = await all(await petsOf(ctx, customer.id), (p) => ctx.data.visits.list(new VisitCriteria().petId().eq(p.id)));
      const visits = await all(
        perPet
          .flat()
          .sort((a, b) => b.start.localeCompare(a.start))
          .slice(0, 100),
        (v) => visitRow(ctx.data, v),
      );
      const sales = await all(
        (await ctx.data.sales.list(new SaleCriteria().customerId().eq(customer.id))).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 100),
        (s) => saleRow(ctx.data, s),
      );
      return { visits, sales };
    },
  },

  {
    method: 'GET',
    path: '/pets',
    async run(ctx) {
      const speciesId = ctx.query.get('especie') || undefined;
      const size = queryChoice(ctx, 'porte', SIZES);
      const customerId = queryId(ctx, 'tutor');
      const criteria = new PetCriteria();
      if (speciesId) criteria.speciesId().eq(speciesId);
      if (size) criteria.size().eq(size);
      if (customerId !== undefined) criteria.customerId().eq(customerId);
      const rows = await all(await ctx.data.pets.list(criteria), (p) => petRow(ctx.data, p));
      const search = textFilter<PetRow>(ctx.query.get('q'), (r) => `${r.name} ${r.customerName} ${r.breedName} ${r.speciesName}`);
      return paginate(ctx, search ? rows.filter(search) : rows, PET_SORT, [{ field: 'name', desc: false }]);
    },
  },
  { method: 'GET', path: '/pets/:id', run: async (ctx) => petRow(ctx.data, await getPet(ctx)) },
  {
    method: 'POST',
    path: '/pets',
    profiles: ['gerente', 'recepcao', 'veterinario'],
    async run(ctx) {
      const fields = await readPet(ctx, await bodyOf(ctx));
      return created(await petRow(ctx.data, await ctx.data.pets.create(fields)));
    },
  },
  {
    method: 'PUT',
    path: '/pets/:id',
    profiles: ['gerente', 'recepcao', 'veterinario'],
    async run(ctx) {
      const current = await getPet(ctx);
      const fields = await readPet(ctx, await bodyOf(ctx), current);
      return petRow(ctx.data, await ctx.data.pets.save({ ...current, ...fields }));
    },
  },
  {
    method: 'DELETE',
    path: '/pets/:id',
    profiles: ['gerente', 'recepcao'],
    async run(ctx) {
      const pet = await getPet(ctx);
      if ((await ctx.data.visits.count(new VisitCriteria().petId().eq(pet.id))) > 0) throw conflict('customers.petInUse');
      await removePet(ctx, pet);
      return undefined;
    },
  },
  { method: 'GET', path: '/pets/:id/vacinas', run: async (ctx) => vaccinesOf(ctx, (await getPet(ctx)).id) },
  {
    method: 'PUT',
    path: '/pets/:id/vacinas',
    profiles: ['gerente', 'recepcao', 'veterinario'],
    async run(ctx) {
      const pet = await getPet(ctx);
      const list = await listBodyOf(ctx);
      const current = await ctx.data.vaccines.list(new VaccineCriteria().petId().eq(pet.id));
      const items = list.map((raw) => {
        const o = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
        const id = int(o, 'id', { label: 'Id da vacina', required: false });
        if (id !== undefined && !current.some((v) => v.id === id)) throw invalid('customers.vaccineNotOfPet', { id });
        const date = isoDate(o, 'date', { label: 'Data da vacina' });
        const next = o['next'] === null || o['next'] === undefined || o['next'] === '' ? null : isoDate(o, 'next', { label: 'Próxima dose' });
        if (next && next < date) throw invalid('customers.vaccineNextDose');
        return { id, petId: pet.id, name: str(o, 'name', { label: 'Vacina', max: 60 }), date, batch: str(o, 'batch', { label: 'Lote', required: false, max: 30 }) ?? '', next };
      });
      const keep = new Set(items.map((i) => i.id).filter((id) => id !== undefined));
      const drop = current.filter((v) => !keep.has(v.id)).map((v) => v.id);
      if (drop.length) await ctx.data.vaccines.delete(new VaccineCriteria().vaccineId().in(drop));
      for (const { id, ...fields } of items) {
        if (id === undefined) await ctx.data.vaccines.create(fields);
        else await ctx.data.vaccines.save({ id, ...fields } as Vaccine);
      }
      return vaccinesOf(ctx, pet.id);
    },
  },
  {
    method: 'GET',
    path: '/pets/:id/prontuario',
    async run(ctx) {
      const notes = await ctx.data.medicalNotes.list(new MedicalNoteCriteria().petId().eq((await getPet(ctx)).id));
      return all(
        notes.sort((a, b) => b.date.localeCompare(a.date)),
        async (n) => ({ ...n, vetName: await userName(ctx.data, n.vetId) }),
      );
    },
  },
  {
    method: 'POST',
    path: '/pets/:id/prontuario',
    async run(ctx) {
      if (ctx.user.profile !== 'veterinario' && ctx.user.profile !== 'gerente') throw forbidden('customers.recordVetOnly');
      const pet = await getPet(ctx);
      const body = await bodyOf(ctx);
      const html = sanitizeHtml(str(body, 'html', { label: 'Anotação', max: 50_000 }));
      const attachmentIds = ints(body, 'attachmentIds', { label: 'Anexos', required: false }) ?? [];
      for (const id of attachmentIds) if (!(await ctx.data.fileRecords.fetchById(id))) throw invalid('customers.attachmentMissing', { id });
      const note = await ctx.data.medicalNotes.create({ petId: pet.id, date: ctx.data.context.now(), vetId: ctx.user.id, html, attachmentIds });
      return created({ ...note, vetName: ctx.user.name });
    },
  },
  {
    method: 'POST',
    path: '/pets/:id/fotos',
    profiles: ['gerente', 'recepcao', 'veterinario', 'banho_tosa'],
    async run(ctx) {
      const pet = await getPet(ctx);
      const files = await saveUploads(ctx, 'file', /^image\/(png|jpeg|gif|webp)$/);
      const photoIds = [...pet.photoIds, ...files.map((f) => f.id)];
      const updated = await ctx.data.pets.save({ ...pet, photoIds, mainPhotoId: pet.mainPhotoId ?? files[0]!.id });
      return created({ files, pet: await petRow(ctx.data, updated) });
    },
  },
  {
    method: 'GET',
    path: '/pets/:id/genealogia',
    async run(ctx) {
      const pet = await getPet(ctx);
      const children = (await childrenOf(ctx, pet.id)).map((p) => ({ id: p.id, name: p.name, sex: p.sex, birth: p.birth, photoUrl: petPhotoUrl(p) }));
      return { ...(await pedigree(ctx, pet.id, 3))!, children };
    },
  },

  {
    method: 'GET',
    path: '/especies',
    async run(ctx) {
      return all(await ctx.data.species.list(new SpeciesCriteria()), async (s) => ({
        ...s,
        breedCount: await ctx.data.breeds.count(new BreedCriteria().speciesId().eq(s.id)),
        petCount: await ctx.data.pets.count(new PetCriteria().speciesId().eq(s.id)),
      }));
    },
  },
  {
    method: 'GET',
    path: '/racas',
    async run(ctx) {
      const speciesId = ctx.query.get('especie') || undefined;
      const criteria = new BreedCriteria();
      if (speciesId) criteria.speciesId().eq(speciesId);
      return all(await ctx.data.breeds.list(criteria), async (b) => ({ ...b, petCount: await ctx.data.pets.count(new PetCriteria().breedId().eq(b.id)) }));
    },
  },
  {
    method: 'GET',
    path: '/cep/:cep',
    run(ctx) {
      const info = cepInfo(ctx.params['cep'] ?? '');
      if (!info) throw notFound('cep');
      return info;
    },
  },
];

async function removePet(ctx: Ctx, pet: Pet): Promise<void> {
  await ctx.data.vaccines.delete(new VaccineCriteria().petId().eq(pet.id));
  await ctx.data.medicalNotes.delete(new MedicalNoteCriteria().petId().eq(pet.id));
  for (const child of await childrenOf(ctx, pet.id)) {
    await ctx.data.pets.save({ ...child, fatherId: child.fatherId === pet.id ? null : child.fatherId, motherId: child.motherId === pet.id ? null : child.motherId });
  }
  await ctx.data.pets.delete(new PetCriteria().petId().eq(pet.id));
}
