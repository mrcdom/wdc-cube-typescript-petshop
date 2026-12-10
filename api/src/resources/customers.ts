/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Tutores, pets (vacinas, prontuário, fotos, genealogia), espécies e raças — área A (fase 2).
 */
import { SIZES, type Customer, type Pet, type Vaccine } from 'petshop-presentation/domain';
import { conflict, created, forbidden, invalid, notFound } from '../http';
import { paginate, textFilter, type Sortable } from '../query';
import { bodyOf, idParam, listBodyOf, queryChoice, queryId, type Ctx, type Route } from '../route';
import { CUSTOMER_SITUATIONS } from '../seed/campaigns';
import { cepInfo } from '../seed/cep';
import { isValidCpf, onlyDigits, sanitizeHtml } from '../util/text';
import { bool, int, ints, isoDate, oneOf, str } from '../validate';
import { saveUploads } from './files';
import { customerRow, petPhotoUrl, petRow, saleRow, userName, visitRow, type CustomerRow, type PetRow } from './shared';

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

function getCustomer(ctx: Ctx, id = idParam(ctx)): Customer {
  const customer = ctx.db.c('tutores').get(id);
  if (!customer) throw notFound('Tutor');
  return customer;
}

/** Valida os campos do tutor; com `current`, os ausentes ficam como estão. */
function readCustomer(ctx: Ctx, body: Record<string, unknown>, current?: Customer): Omit<Customer, 'id' | 'createdAt' | 'balance'> {
  const partial = current !== undefined;
  const name = str(body, 'name', { label: 'Nome', min: 3, max: 80, required: !partial }) ?? current!.name;
  let cpf = current?.cpf ?? '';
  if (body['cpf'] !== undefined || !partial) {
    cpf = onlyDigits(str(body, 'cpf', { label: 'CPF' }));
    if (!isValidCpf(cpf)) throw invalid('CPF inválido.');
    if (ctx.db.c('tutores').all().some((c) => c.cpf === cpf && c.id !== current?.id)) throw conflict('Já existe um tutor com este CPF.');
  }
  let phones = current?.phones ?? [];
  if (body['phones'] !== undefined || !partial) {
    if (!Array.isArray(body['phones']) || !body['phones'].length) throw invalid('Informe ao menos um telefone.');
    phones = body['phones'].map((p) => {
      const digits = onlyDigits(String(p));
      if (digits.length < 10 || digits.length > 11) throw invalid(`Telefone inválido: ${String(p)}.`);
      return digits;
    });
  }
  const email = str(body, 'email', { label: 'E-mail', required: false, max: 120, pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/ }) ?? current?.email ?? '';
  let cep = current?.cep ?? '';
  if (body['cep'] !== undefined) {
    cep = onlyDigits(str(body, 'cep', { label: 'CEP', required: false }) ?? '');
    if (cep && cep.length !== 8) throw invalid('CEP deve ter 8 dígitos.');
  }
  const address = str(body, 'address', { label: 'Endereço', required: false, max: 200 }) ?? current?.address ?? '';
  let referredBy = current?.referredBy ?? null;
  if (body['referredBy'] !== undefined) {
    referredBy = body['referredBy'] === null ? null : int(body, 'referredBy', { label: 'Indicado por' });
    if (referredBy !== null && (!ctx.db.c('tutores').get(referredBy) || referredBy === current?.id)) throw invalid('Quem indicou não existe.');
  }
  const marketing = bool(body, 'marketing', { label: 'Aceita marketing', required: false }) ?? current?.marketing ?? false;
  const unitId = int(body, 'unitId', { label: 'Unidade', required: false }) ?? current?.unitId ?? ctx.user.unitIds[0]!;
  if (!ctx.db.c('unidades').get(unitId)) throw invalid('Unidade inexistente.');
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

function getPet(ctx: Ctx, id = idParam(ctx)): Pet {
  const pet = ctx.db.c('pets').get(id);
  if (!pet) throw notFound('Pet');
  return pet;
}

function readParent(ctx: Ctx, body: Record<string, unknown>, field: 'fatherId' | 'motherId', speciesId: string, current?: Pet): number | null {
  if (body[field] === undefined) return current?.[field] ?? null;
  if (body[field] === null) return null;
  const id = int(body, field, { label: field === 'fatherId' ? 'Pai' : 'Mãe' });
  const parent = ctx.db.c('pets').get(id);
  const sex = field === 'fatherId' ? 'M' : 'F';
  if (!parent || parent.id === current?.id || parent.speciesId !== speciesId || parent.sex !== sex) {
    throw invalid(`${field === 'fatherId' ? 'Pai' : 'Mãe'} inválido: precisa ser um pet da mesma espécie e do sexo ${sex}.`);
  }
  return id;
}

/** Valida os campos do pet; com `current`, os ausentes ficam como estão. */
function readPet(ctx: Ctx, body: Record<string, unknown>, current?: Pet): Omit<Pet, 'id'> {
  const partial = current !== undefined;
  const customerId = int(body, 'customerId', { label: 'Tutor', required: !partial }) ?? current!.customerId;
  if (!ctx.db.c('tutores').get(customerId)) throw invalid('Tutor inexistente.');
  const name = str(body, 'name', { label: 'Nome', max: 40, required: !partial }) ?? current!.name;
  const speciesId = str(body, 'speciesId', { label: 'Espécie', required: !partial }) ?? current!.speciesId;
  if (!ctx.db.c('especies').get(speciesId)) throw invalid('Espécie inexistente.');
  let breedId = current?.breedId ?? null;
  if (body['breedId'] !== undefined) breedId = body['breedId'] === null ? null : int(body, 'breedId', { label: 'Raça' });
  if (breedId !== null && ctx.db.c('racas').get(breedId)?.speciesId !== speciesId) throw invalid('A raça não é da espécie escolhida.');
  const size = oneOf(body, 'size', SIZES, { label: 'Porte', required: !partial }) ?? current!.size;
  const sex = oneOf(body, 'sex', ['M', 'F'] as const, { label: 'Sexo', required: !partial }) ?? current!.sex;
  const coat = str(body, 'coat', { label: 'Pelagem', required: false, max: 40 }) ?? current?.coat ?? '';
  let birth = current?.birth ?? null;
  if (body['birth'] !== undefined) birth = body['birth'] === null ? null : isoDate(body, 'birth', { label: 'Nascimento' });
  if (birth && birth > ctx.server.now().slice(0, 10)) throw invalid('Nascimento no futuro.');
  const neutered = bool(body, 'neutered', { label: 'Castrado', required: false }) ?? current?.neutered ?? false;
  const allergies = str(body, 'allergies', { label: 'Alergias', required: false, max: 200 }) ?? current?.allergies ?? '';
  let weights = current?.weights ?? [];
  if (body['weights'] !== undefined) {
    if (!Array.isArray(body['weights'])) throw invalid('Pesagens deve ser uma lista.');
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
    if (photoIds.some((id) => !current?.photoIds.includes(id))) throw invalid('Fotos: só é possível reordenar ou retirar fotos já enviadas.');
  }
  let mainPhotoId = current?.mainPhotoId ?? null;
  if (body['mainPhotoId'] !== undefined) mainPhotoId = body['mainPhotoId'] === null ? null : int(body, 'mainPhotoId', { label: 'Foto principal' });
  if (mainPhotoId !== null && !photoIds.includes(mainPhotoId)) mainPhotoId = null;
  const fatherId = readParent(ctx, body, 'fatherId', speciesId, current);
  const motherId = readParent(ctx, body, 'motherId', speciesId, current);
  return { customerId, name, speciesId, breedId, size, sex, coat, birth, neutered, weights, photoIds, mainPhotoId, fatherId, motherId, allergies };
}

/** Nó da genealogia. */
export interface PedigreeNode {
  id: number;
  name: string;
  sex: 'M' | 'F';
  breedName: string;
  birth: string | null;
  photoUrl: string;
  father: PedigreeNode | null;
  mother: PedigreeNode | null;
}

function pedigree(ctx: Ctx, id: number | null, depth: number): PedigreeNode | null {
  const pet = id === null ? undefined : ctx.db.c('pets').get(id);
  if (!pet) return null;
  return {
    id: pet.id,
    name: pet.name,
    sex: pet.sex,
    breedName: pet.breedId ? (ctx.db.c('racas').get(pet.breedId)?.name ?? '') : '',
    birth: pet.birth,
    photoUrl: petPhotoUrl(pet),
    father: depth > 0 ? pedigree(ctx, pet.fatherId, depth - 1) : null,
    mother: depth > 0 ? pedigree(ctx, pet.motherId, depth - 1) : null,
  };
}

const today = (ctx: Ctx) => ctx.server.now().slice(0, 10);

export const customerRoutes: Route[] = [
  {
    method: 'GET',
    path: '/tutores',
    run(ctx) {
      const situation = queryChoice(ctx, 'situacao', CUSTOMER_SITUATIONS);
      const unitId = queryId(ctx, 'unidade');
      const search = textFilter<Customer>(ctx.query.get('q'), (c) => `${c.name} ${c.cpf} ${c.email} ${c.phones.join(' ')}`);
      const day = today(ctx);
      const rows = ctx.db
        .c('tutores')
        .all()
        .filter((c) => (unitId === undefined || c.unitId === unitId) && (!search || search(c)))
        .map((c) => customerRow(ctx.db, c, day))
        .filter((r) => !situation || r.situation === situation);
      return paginate(ctx, rows, CUSTOMER_SORT, [{ field: 'name', desc: false }]);
    },
  },
  { method: 'GET', path: '/tutores/:id', run: (ctx) => customerRow(ctx.db, getCustomer(ctx), today(ctx)) },
  {
    method: 'POST',
    path: '/tutores',
    profiles: ['gerente', 'recepcao', 'caixa'],
    async run(ctx) {
      const fields = readCustomer(ctx, await bodyOf(ctx));
      const customer = ctx.db.insert('tutores', { ...fields, balance: 0, createdAt: ctx.server.now() });
      return created(customerRow(ctx.db, customer, today(ctx)));
    },
  },
  {
    method: 'PUT',
    path: '/tutores/:id',
    profiles: ['gerente', 'recepcao', 'caixa'],
    async run(ctx) {
      const current = getCustomer(ctx);
      const fields = readCustomer(ctx, await bodyOf(ctx), current);
      return customerRow(ctx.db, ctx.db.put('tutores', { ...current, ...fields }), today(ctx));
    },
  },
  {
    method: 'DELETE',
    path: '/tutores/:id',
    profiles: ['gerente', 'recepcao'],
    run(ctx) {
      const customer = getCustomer(ctx);
      const pets = ctx.db.c('pets').by('customerId', customer.id);
      const visits = pets.some((p) => ctx.db.c('atendimentos').by('petId', p.id).length > 0);
      const sales = ctx.db.c('vendas').by('customerId', customer.id).length > 0;
      if (visits || sales) throw conflict('O tutor tem atendimentos ou compras registrados e não pode ser excluído.');
      for (const pet of [...pets]) removePet(ctx, pet);
      ctx.db.remove('tutores', customer.id);
      return undefined;
    },
  },
  { method: 'GET', path: '/tutores/:id/pets', run: (ctx) => ctx.db.c('pets').by('customerId', getCustomer(ctx).id).map((p) => petRow(ctx.db, p)) },
  {
    method: 'GET',
    path: '/tutores/:id/historico',
    run(ctx) {
      const customer = getCustomer(ctx);
      const visits = ctx.db
        .c('pets')
        .by('customerId', customer.id)
        .flatMap((p) => ctx.db.c('atendimentos').by('petId', p.id))
        .sort((a, b) => b.start.localeCompare(a.start))
        .slice(0, 100)
        .map((v) => visitRow(ctx.db, v));
      const sales = [...ctx.db.c('vendas').by('customerId', customer.id)]
        .sort((a, b) => b.at.localeCompare(a.at))
        .slice(0, 100)
        .map((s) => saleRow(ctx.db, s));
      return { visits, sales };
    },
  },

  {
    method: 'GET',
    path: '/pets',
    run(ctx) {
      const speciesId = ctx.query.get('especie') || undefined;
      const size = queryChoice(ctx, 'porte', SIZES);
      const customerId = queryId(ctx, 'tutor');
      const rows = ctx.db
        .c('pets')
        .all()
        .filter((p) => (!speciesId || p.speciesId === speciesId) && (!size || p.size === size) && (customerId === undefined || p.customerId === customerId))
        .map((p) => petRow(ctx.db, p));
      const search = textFilter<PetRow>(ctx.query.get('q'), (r) => `${r.name} ${r.customerName} ${r.breedName} ${r.speciesName}`);
      return paginate(ctx, search ? rows.filter(search) : rows, PET_SORT, [{ field: 'name', desc: false }]);
    },
  },
  { method: 'GET', path: '/pets/:id', run: (ctx) => petRow(ctx.db, getPet(ctx)) },
  {
    method: 'POST',
    path: '/pets',
    profiles: ['gerente', 'recepcao', 'veterinario'],
    async run(ctx) {
      const fields = readPet(ctx, await bodyOf(ctx));
      return created(petRow(ctx.db, ctx.db.insert('pets', fields)));
    },
  },
  {
    method: 'PUT',
    path: '/pets/:id',
    profiles: ['gerente', 'recepcao', 'veterinario'],
    async run(ctx) {
      const current = getPet(ctx);
      return petRow(ctx.db, ctx.db.put('pets', { ...current, ...readPet(ctx, await bodyOf(ctx), current) }));
    },
  },
  {
    method: 'DELETE',
    path: '/pets/:id',
    profiles: ['gerente', 'recepcao'],
    run(ctx) {
      const pet = getPet(ctx);
      if (ctx.db.c('atendimentos').by('petId', pet.id).length) throw conflict('O pet tem atendimentos registrados e não pode ser excluído.');
      removePet(ctx, pet);
      return undefined;
    },
  },
  {
    method: 'GET',
    path: '/pets/:id/vacinas',
    run: (ctx) => [...ctx.db.c('vacinas').by('petId', getPet(ctx).id)].sort((a, b) => b.date.localeCompare(a.date)),
  },
  {
    method: 'PUT',
    path: '/pets/:id/vacinas',
    profiles: ['gerente', 'recepcao', 'veterinario'],
    async run(ctx) {
      const pet = getPet(ctx);
      const list = await listBodyOf(ctx);
      const current = ctx.db.c('vacinas').by('petId', pet.id);
      const items = list.map((raw) => {
        const o = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
        const id = int(o, 'id', { label: 'Id da vacina', required: false });
        if (id !== undefined && !current.some((v) => v.id === id)) throw invalid(`Vacina ${id} não é deste pet.`);
        const date = isoDate(o, 'date', { label: 'Data da vacina' });
        const next = o['next'] === null || o['next'] === undefined || o['next'] === '' ? null : isoDate(o, 'next', { label: 'Próxima dose' });
        if (next && next < date) throw invalid('A próxima dose não pode ser antes da aplicação.');
        return { id, petId: pet.id, name: str(o, 'name', { label: 'Vacina', max: 60 }), date, batch: str(o, 'batch', { label: 'Lote', required: false, max: 30 }) ?? '', next };
      });
      const keep = new Set(items.map((i) => i.id).filter((id) => id !== undefined));
      for (const v of [...current]) if (!keep.has(v.id)) ctx.db.remove('vacinas', v.id);
      for (const item of items) {
        if (item.id === undefined) ctx.db.insert('vacinas', { ...item, id: undefined } as unknown as Omit<Vaccine, 'id'>);
        else ctx.db.put('vacinas', item as Vaccine);
      }
      return [...ctx.db.c('vacinas').by('petId', pet.id)].sort((a, b) => b.date.localeCompare(a.date));
    },
  },
  {
    method: 'GET',
    path: '/pets/:id/prontuario',
    run: (ctx) =>
      [...ctx.db.c('prontuario').by('petId', getPet(ctx).id)].sort((a, b) => b.date.localeCompare(a.date)).map((n) => ({ ...n, vetName: userName(ctx.db, n.vetId) })),
  },
  {
    method: 'POST',
    path: '/pets/:id/prontuario',
    async run(ctx) {
      if (ctx.user.profile !== 'veterinario' && ctx.user.profile !== 'gerente') throw forbidden('Só veterinários escrevem no prontuário.');
      const pet = getPet(ctx);
      const body = await bodyOf(ctx);
      const html = sanitizeHtml(str(body, 'html', { label: 'Anotação', max: 50_000 }));
      const attachmentIds = ints(body, 'attachmentIds', { label: 'Anexos', required: false }) ?? [];
      for (const id of attachmentIds) if (!ctx.db.c('arquivos').get(id)) throw invalid(`Anexo ${id} não existe.`);
      const note = ctx.db.insert('prontuario', { petId: pet.id, date: ctx.server.now(), vetId: ctx.user.id, html, attachmentIds });
      return created({ ...note, vetName: ctx.user.name });
    },
  },
  {
    method: 'POST',
    path: '/pets/:id/fotos',
    profiles: ['gerente', 'recepcao', 'veterinario', 'banho_tosa'],
    async run(ctx) {
      const pet = getPet(ctx);
      const files = await saveUploads(ctx, 'file', /^image\/(png|jpeg|gif|webp)$/);
      const photoIds = [...pet.photoIds, ...files.map((f) => f.id)];
      const updated = ctx.db.put('pets', { ...pet, photoIds, mainPhotoId: pet.mainPhotoId ?? files[0]!.id });
      return created({ files, pet: petRow(ctx.db, updated) });
    },
  },
  {
    method: 'GET',
    path: '/pets/:id/genealogia',
    run(ctx) {
      const pet = getPet(ctx);
      const children = ctx.db
        .c('pets')
        .all()
        .filter((p) => p.fatherId === pet.id || p.motherId === pet.id)
        .map((p) => ({ id: p.id, name: p.name, sex: p.sex, birth: p.birth, photoUrl: petPhotoUrl(p) }));
      return { ...pedigree(ctx, pet.id, 3)!, children };
    },
  },

  {
    method: 'GET',
    path: '/especies',
    run(ctx) {
      return ctx.db
        .c('especies')
        .all()
        .map((s) => ({ ...s, breedCount: ctx.db.c('racas').by('speciesId', s.id).length, petCount: ctx.db.c('pets').by('speciesId', s.id).length }));
    },
  },
  {
    method: 'GET',
    path: '/racas',
    run(ctx) {
      const speciesId = ctx.query.get('especie') || undefined;
      return ctx.db
        .c('racas')
        .all()
        .filter((b) => !speciesId || b.speciesId === speciesId)
        .map((b) => ({ ...b, petCount: ctx.db.c('pets').by('breedId', b.id).length }));
    },
  },
  {
    method: 'GET',
    path: '/cep/:cep',
    run(ctx) {
      const info = cepInfo(ctx.params['cep'] ?? '');
      if (!info) throw notFound('CEP');
      return info;
    },
  },
];

function removePet(ctx: Ctx, pet: Pet): void {
  for (const v of [...ctx.db.c('vacinas').by('petId', pet.id)]) ctx.db.remove('vacinas', v.id);
  for (const n of [...ctx.db.c('prontuario').by('petId', pet.id)]) ctx.db.remove('prontuario', n.id);
  for (const child of ctx.db.c('pets').all().filter((p) => p.fatherId === pet.id || p.motherId === pet.id)) {
    ctx.db.put('pets', { ...child, fatherId: child.fatherId === pet.id ? null : child.fatherId, motherId: child.motherId === pet.id ? null : child.motherId });
  }
  ctx.db.remove('pets', pet.id);
}
