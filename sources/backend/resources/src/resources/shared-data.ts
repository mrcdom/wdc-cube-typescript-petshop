/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * O que vários recursos leem, sobre os repositórios (`ctx.data`): cache por versão, linhas com nomes juntados
 * (tutor, raça, profissional...) e a situação do tutor. Mesmos nomes e mesmos resultados de `shared.ts` (a versão
 * legada sobre `Store`), mas assíncronos e válidos em qualquer backend. As formas de linha (`XxxRow`) estão nos
 * tipos da API (`petshop-shared-api`).
 *
 * Textos traduzíveis (nomes de espécie, serviço, categoria...) saem no idioma do contexto de `data`.
 */
import type {
  Customer,
  CustomerRow,
  CustomerSituation,
  Pet,
  PetRow,
  Product,
  ProductRow,
  Sale,
  SaleSummary,
  StockLevel,
  StockStatus,
  Visit,
  VisitRow,
} from 'petshop-shared-api';
import { BreedCriteria, CategoryCriteria, CustomerCriteria, PetCriteria, SaleCriteria, SpeciesCriteria, StockLevelCriteria, SupplierCriteria, UnitCriteria, UserCriteria, VisitCriteria } from 'petshop-backend-domain';
import type { PetshopData } from 'petshop-backend-domain';
import type { VersionStamp } from 'petshop-backend-domain';
import { situationFrom } from 'petshop-backend-domain';
import { dayNumber } from 'petshop-backend-domain/util/dates';

/** O que `memo` precisa de um repositório: o carimbo de versão, se o backend o oferecer. */
export interface Versioned {
  version?(): VersionStamp;
}

const caches = new WeakMap<object, Map<string, { stamps: VersionStamp[]; value: Promise<unknown> }>>();
/** Cache de um pedido só (os dados do pedido, `PetshopData`): o dos backends sem carimbo de versão. */
const requestCaches = new WeakMap<PetshopData, Map<string, Promise<unknown>>>();

/** Guarda o cálculo enquanto durar o pedido (`data` é de um pedido só); um cálculo que falha sai do cache. */
function perRequest<T>(data: PetshopData, key: string, compute: () => Promise<T>): Promise<T> {
  let cache = requestCaches.get(data);
  if (!cache) requestCaches.set(data, (cache = new Map()));
  const hit = cache.get(key);
  if (hit) return hit as Promise<T>;
  const value = compute();
  cache.set(key, value);
  value.catch(() => {
    if (cache.get(key) === value) cache.delete(key);
  });
  return value;
}

/**
 * Valor calculado sobre repositórios, refeito só quando algum deles muda.
 *
 * Funciona nos dois backends: guarda entre pedidos apenas se TODOS os `deps` oferecem `version()` (a memória
 * oferece). Sem carimbo (o SQL), guarda só durante o pedido (`data` é de um pedido): as linhas de uma listagem
 * (`customerRow` de 2400 tutores) dividem um cálculo só, e o pedido seguinte recalcula. Dentro de um pedido, o valor
 * é o da 1ª leitura: uma rota que grava numa coleção de `deps` e depois relê o valor deve usar outra chave. O cache fica preso à tabela do primeiro dependente (vive enquanto ela viver) e a
 * chave leva o idioma do contexto, pois o valor pode ter textos traduzidos. `deps` precisa listar toda coleção lida
 * por `compute`. Guarda a promessa, não o valor: pedidos que chegam enquanto o cálculo corre (um `Promise.all` de
 * linhas, por exemplo) esperam o mesmo cálculo em vez de cada um reler as coleções; um cálculo que falha sai do cache.
 */
export async function memo<T>(data: PetshopData, key: string, deps: readonly Versioned[], compute: () => Promise<T>): Promise<T> {
  const stamps: VersionStamp[] = [];
  for (const dep of deps) {
    const stamp = dep.version?.();
    if (!stamp) return perRequest(data, key, compute);
    stamps.push(stamp);
  }
  if (stamps.length === 0) return compute();
  let cache = caches.get(stamps[0]!.owner);
  if (!cache) caches.set(stamps[0]!.owner, (cache = new Map()));
  const fullKey = `${data.context.locale}|${key}`;
  const same = (a: VersionStamp[]) => a.length === stamps.length && a.every((s, i) => s.owner === stamps[i]!.owner && s.version === stamps[i]!.version);
  const hit = cache.get(fullKey);
  if (hit && same(hit.stamps)) return hit.value as Promise<T>;
  // guarda com as versões de ANTES do cálculo: se algo mudou no meio, o próximo pedido recalcula
  const value = compute();
  cache.set(fullKey, { stamps, value });
  value.catch(() => {
    if (cache.get(fullKey)?.value === value) cache.delete(fullKey);
  });
  return value;
}

/** Nome de um usuário (ou vazio). */
export async function userName(data: PetshopData, id: number | null | undefined): Promise<string> {
  return id ? ((await data.users.fetchById(id))?.name ?? '') : '';
}

/** Dia (desde 1970) da última atividade de cada tutor: atendimento não cancelado ou compra. */
export function lastActivity(data: PetshopData, today: string): Promise<Map<number, number>> {
  return memo(data, `atividade:${today}`, [data.visits, data.sales, data.pets], async () => {
    const todayDay = dayNumber(today);
    const owner = new Map((await data.pets.list(new PetCriteria())).map((p) => [p.id, p.customerId]));
    const last = new Map<number, number>();
    const touch = (customerId: number | undefined, day: number) => {
      if (customerId !== undefined && day <= todayDay && day > (last.get(customerId) ?? -Infinity)) last.set(customerId, day);
    };
    for (const v of await data.visits.list(new VisitCriteria())) if (v.status !== 'cancelado') touch(owner.get(v.petId), dayNumber(v.start));
    for (const s of await data.sales.list(new SaleCriteria().status().eq('paga'))) if (s.customerId) touch(s.customerId, dayNumber(s.at));
    return last;
  });
}

/** Situação do tutor (ativo, inativo, devedor) na data. */
export async function situationOf(data: PetshopData, customer: Customer, today: string): Promise<CustomerSituation> {
  return situationFrom(customer.balance, (await lastActivity(data, today)).get(customer.id), dayNumber(today), dayNumber(customer.createdAt));
}

/** Linha de tutor. */
export async function customerRow(data: PetshopData, customer: Customer, today: string): Promise<CustomerRow> {
  return {
    ...customer,
    petCount: await data.pets.count(new PetCriteria().customerId().eq(customer.id)),
    situation: await situationOf(data, customer, today),
    unitName: (await data.units.fetchById(customer.unitId))?.name ?? '',
  };
}

/**
 * Linhas de tutor em lote (listagens): as contagens de pets, as unidades e a última atividade lidas uma vez, em vez
 * de duas leituras por tutor (no SQL, 2400 tutores eram ~4800 consultas). Mesmo resultado de `customerRow`.
 */
export async function customerRows(data: PetshopData, customers: readonly Customer[], today: string): Promise<CustomerRow[]> {
  if (customers.length === 0) return [];
  const [pets, units, last] = await Promise.all([data.pets.list(new PetCriteria()), data.units.list(new UnitCriteria()), lastActivity(data, today)]);
  const petCount = new Map<number, number>();
  for (const pet of pets) petCount.set(pet.customerId, (petCount.get(pet.customerId) ?? 0) + 1);
  const unitName = new Map(units.map((u) => [u.id, u.name]));
  const todayDay = dayNumber(today);
  return customers.map((customer) => ({
    ...customer,
    petCount: petCount.get(customer.id) ?? 0,
    situation: situationFrom(customer.balance, last.get(customer.id), todayDay, dayNumber(customer.createdAt)),
    unitName: unitName.get(customer.unitId) ?? '',
  }));
}

/**
 * Linhas de tutor com a situação já conhecida (calculada pelo repositório: critério `situation`): as contagens de
 * pets e as unidades lidas uma vez; com poucos tutores (uma página), só os pets deles. Mesmo resultado de `customerRow`.
 */
export async function customerRowsWith(
  data: PetshopData,
  customers: readonly Customer[],
  situation: (customer: Customer) => CustomerSituation,
): Promise<CustomerRow[]> {
  if (customers.length === 0) return [];
  const ids = customers.map((c) => c.id);
  const [pets, units] = await Promise.all([
    data.pets.list(ids.length <= 100 ? new PetCriteria().customerId().in(ids) : new PetCriteria()),
    data.units.list(new UnitCriteria()),
  ]);
  const petCount = new Map<number, number>();
  for (const pet of pets) petCount.set(pet.customerId, (petCount.get(pet.customerId) ?? 0) + 1);
  const unitName = new Map(units.map((u) => [u.id, u.name]));
  return customers.map((customer) => ({
    ...customer,
    petCount: petCount.get(customer.id) ?? 0,
    situation: situation(customer),
    unitName: unitName.get(customer.unitId) ?? '',
  }));
}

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

/** Linha de atendimento. */
export async function visitRow(data: PetshopData, visit: Visit): Promise<VisitRow> {
  const pet = await data.pets.fetchById(visit.petId);
  const customer = pet ? await data.customers.fetchById(pet.customerId) : null;
  const services = (await Promise.all(visit.serviceIds.map((id) => data.services.fetchById(id)))).filter((s) => s !== null);
  return {
    ...visit,
    petName: pet?.name ?? '(excluído)',
    speciesId: pet?.speciesId ?? '',
    customerId: customer?.id ?? 0,
    customerName: customer?.name ?? '',
    serviceNames: services.map((s) => s.name),
    category: services[0]?.category ?? '',
    color: services[0]?.color ?? '#888888',
    professionalName: await userName(data, visit.professionalId),
    price: services.reduce((sum, s) => sum + (pet ? s.prices[pet.size] : s.prices.M), 0),
  };
}

/** Caminho de categorias até a raiz ("Alimentação › Ração para cães › ..."). */
export async function categoryPath(data: PetshopData, categoryId: number): Promise<string[]> {
  const names: string[] = [];
  let current = await data.categories.fetchById(categoryId);
  for (let guard = 0; current && guard < 10; guard++) {
    names.unshift(current.name);
    current = current.parentId === null ? null : await data.categories.fetchById(current.parentId);
  }
  return names;
}

/** Ids da categoria e de todas as descendentes. */
export async function categoryAndDescendants(data: PetshopData, categoryId: number): Promise<Set<number>> {
  const ids = new Set([categoryId]);
  const all = await data.categories.list(new CategoryCriteria());
  for (let grew = true; grew; ) {
    grew = false;
    for (const c of all) if (c.parentId !== null && ids.has(c.parentId) && !ids.has(c.id)) ids.add(c.id), (grew = true);
  }
  return ids;
}

/** Situação de um nível de estoque (puro; o mesmo de `shared.ts`). */
export function stockStatus(level: Pick<StockLevel, 'quantity' | 'minimum'>): StockStatus {
  return level.quantity <= 0 ? 'zerado' : level.quantity < level.minimum ? 'baixo' : 'ok';
}

/** Estoque de um produto numa unidade, ou somado nas unidades. */
export async function stockOf(data: PetshopData, product: Product, unitId?: number): Promise<{ quantity: number; minimum: number }> {
  const criteria = new StockLevelCriteria().productId().eq(product.id);
  if (unitId !== undefined) criteria.unitId().eq(unitId);
  const levels = await data.stock.list(criteria);
  return { quantity: levels.reduce((s, l) => s + l.quantity, 0), minimum: levels.reduce((s, l) => s + l.minimum, 0) };
}

/** Linha de produto (estoque da unidade, ou de todas). */
export async function productRow(data: PetshopData, product: Product, unitId?: number): Promise<ProductRow> {
  const path = await categoryPath(data, product.categoryId);
  const stock = await stockOf(data, product, unitId);
  return {
    ...product,
    categoryName: path.at(-1) ?? '',
    categoryPath: path,
    supplierName: (await data.suppliers.fetchById(product.supplierId))?.name ?? '',
    stock: stock.quantity,
    minimum: stock.minimum,
    stockStatus: stockStatus(stock),
    imageUrl: `img/produto/${product.id}.svg`,
  };
}

/**
 * Linhas de vários produtos (estoque da unidade, ou de todas): as mesmas de `productRow`, lendo categorias,
 * fornecedores e estoque uma vez só (em vez de algumas leituras por produto).
 */
export async function productRowsOf(data: PetshopData, products: readonly Product[], unitId?: number): Promise<ProductRow[]> {
  const categories = new Map((await data.categories.list(new CategoryCriteria())).map((c) => [c.id, c]));
  const suppliers = new Map((await data.suppliers.list(new SupplierCriteria())).map((s) => [s.id, s.name]));
  const levels = await data.stock.list(unitId === undefined ? new StockLevelCriteria() : new StockLevelCriteria().unitId().eq(unitId));
  const stock = new Map<number, { quantity: number; minimum: number }>();
  for (const level of levels) {
    const sum = stock.get(level.productId) ?? { quantity: 0, minimum: 0 };
    sum.quantity += level.quantity;
    sum.minimum += level.minimum;
    stock.set(level.productId, sum);
  }
  const pathOf = (categoryId: number): string[] => {
    const names: string[] = [];
    let current = categories.get(categoryId);
    for (let guard = 0; current && guard < 10; guard++) {
      names.unshift(current.name);
      current = current.parentId === null ? undefined : categories.get(current.parentId);
    }
    return names;
  };
  return products.map((product) => {
    const path = pathOf(product.categoryId);
    const level = stock.get(product.id) ?? { quantity: 0, minimum: 0 };
    return {
      ...product,
      categoryName: path.at(-1) ?? '',
      categoryPath: path,
      supplierName: suppliers.get(product.supplierId) ?? '',
      stock: level.quantity,
      minimum: level.minimum,
      stockStatus: stockStatus(level),
      imageUrl: `img/produto/${product.id}.svg`,
    };
  });
}

/** Linha de venda (sem os itens). */
export async function saleRow(data: PetshopData, sale: Sale): Promise<SaleSummary> {
  const { items, ...rest } = sale;
  return {
    ...rest,
    sellerName: await userName(data, sale.sellerId),
    customerName: sale.customerId ? ((await data.customers.fetchById(sale.customerId))?.name ?? '') : '',
    unitName: (await data.units.fetchById(sale.unitId))?.name ?? '',
    itemCount: items.reduce((s, i) => s + i.quantity, 0),
    methods: [...new Set(sale.payments.map((p) => p.method))],
  };
}

/**
 * Linhas de venda em lote (listagens): vendedores, clientes e unidades lidos uma vez, em vez de três leituras por
 * venda. Mesmo resultado de `saleRow`.
 */
export async function saleRows(data: PetshopData, sales: readonly Sale[]): Promise<SaleSummary[]> {
  if (sales.length === 0) return [];
  const customerIds = [...new Set(sales.flatMap((s) => (s.customerId ? [s.customerId] : [])))];
  const [users, units, customers] = await Promise.all([
    data.users.list(new UserCriteria()),
    data.units.list(new UnitCriteria()),
    customerIds.length <= 20
      ? Promise.all(customerIds.map((id) => data.customers.fetchById(id))).then((list) => list.filter((c) => c !== null))
      : data.customers.list(new CustomerCriteria()),
  ]);
  const userName = new Map(users.map((u) => [u.id, u.name]));
  const unitName = new Map(units.map((u) => [u.id, u.name]));
  const customerName = new Map(customers.map((c) => [c.id, c.name]));
  return sales.map((sale) => {
    const { items, ...rest } = sale;
    return {
      ...rest,
      sellerName: sale.sellerId ? (userName.get(sale.sellerId) ?? '') : '',
      customerName: sale.customerId ? (customerName.get(sale.customerId) ?? '') : '',
      unitName: unitName.get(sale.unitId) ?? '',
      itemCount: items.reduce((s, i) => s + i.quantity, 0),
      methods: [...new Set(sale.payments.map((p) => p.method))],
    };
  });
}

/** Nome do item de venda (produto ou serviço). */
export async function itemName(data: PetshopData, item: Sale['items'][number]): Promise<string> {
  return item.kind === 'produto'
    ? ((await data.products.fetchById(item.refId))?.name ?? '(produto excluído)')
    : ((await data.services.fetchById(item.refId))?.name ?? '(serviço excluído)');
}
