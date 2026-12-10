/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * O que vários recursos leem: cache por versão das coleções, linhas com nomes juntados (tutor, raça,
 * profissional...) e a situação do tutor. As formas de linha (`XxxRow`) são da API: as telas que as
 * leem as declaram no próprio `*.api.ts` (o contrato comum, em `domain/`, fica com as entidades).
 */
import type { Customer, Pet, Product, Sale, StockLevel, Visit } from 'petshop-presentation/domain';
import type { CustomerSituation } from '../seed/campaigns';
import { situationFrom } from '../seed/index';
import type { CollectionName } from '../store/schema';
import type { Store } from '../store/store';
import { dayNumber } from '../util/dates';

const caches = new WeakMap<Store, Map<string, { versions: number[]; value: unknown }>>();

/** Valor calculado sobre coleções, refeito só quando alguma delas muda. */
export function memo<T>(db: Store, key: string, deps: readonly CollectionName[], compute: () => T): T {
  let cache = caches.get(db);
  if (!cache) caches.set(db, (cache = new Map()));
  const versions = deps.map((d) => db.c(d).version);
  const hit = cache.get(key);
  if (hit && hit.versions.every((v, i) => v === versions[i])) return hit.value as T;
  const value = compute();
  cache.set(key, { versions, value });
  return value;
}

/** Nome de um usuário (ou vazio). */
export function userName(db: Store, id: number | null | undefined): string {
  return id ? (db.c('usuarios').get(id)?.name ?? '') : '';
}

/** Dia (desde 1970) da última atividade de cada tutor: atendimento não cancelado ou compra. */
export function lastActivity(db: Store, today: string): Map<number, number> {
  return memo(db, `atividade:${today}`, ['atendimentos', 'vendas', 'pets'], () => {
    const todayDay = dayNumber(today);
    const pets = db.c('pets');
    const last = new Map<number, number>();
    const touch = (customerId: number | undefined, day: number) => {
      if (customerId !== undefined && day <= todayDay && day > (last.get(customerId) ?? -Infinity)) last.set(customerId, day);
    };
    for (const v of db.c('atendimentos').all()) if (v.status !== 'cancelado') touch(pets.get(v.petId)?.customerId, dayNumber(v.start));
    for (const s of db.c('vendas').all()) if (s.customerId && s.status === 'paga') touch(s.customerId, dayNumber(s.at));
    return last;
  });
}

/** Situação do tutor (ativo, inativo, devedor) na data. */
export function situationOf(db: Store, customer: Customer, today: string): CustomerSituation {
  return situationFrom(customer.balance, lastActivity(db, today).get(customer.id), dayNumber(today), dayNumber(customer.createdAt));
}

/** Tutor com contagem de pets e situação. */
export type CustomerRow = Customer & { petCount: number; situation: CustomerSituation; unitName: string };

/** Linha de tutor. */
export function customerRow(db: Store, customer: Customer, today: string): CustomerRow {
  return {
    ...customer,
    petCount: db.c('pets').by('customerId', customer.id).length,
    situation: situationOf(db, customer, today),
    unitName: db.c('unidades').get(customer.unitId)?.name ?? '',
  };
}

/** Pet com nomes do tutor, da espécie e da raça, e o endereço da foto. */
export type PetRow = Pet & { customerName: string; speciesName: string; breedName: string; photoUrl: string };

/** Endereço da foto principal (enviada) ou do retrato gerado. */
export function petPhotoUrl(pet: Pet): string {
  return pet.mainPhotoId ? `arquivos/${pet.mainPhotoId}` : `img/pet/${pet.id}.svg`;
}

/** Linha de pet. */
export function petRow(db: Store, pet: Pet): PetRow {
  return {
    ...pet,
    customerName: db.c('tutores').get(pet.customerId)?.name ?? '',
    speciesName: db.c('especies').get(pet.speciesId)?.name ?? '',
    breedName: pet.breedId ? (db.c('racas').get(pet.breedId)?.name ?? '') : '',
    photoUrl: petPhotoUrl(pet),
  };
}

/** Atendimento com os nomes para a agenda. */
export type VisitRow = Visit & {
  petName: string;
  speciesId: string;
  customerId: number;
  customerName: string;
  serviceNames: string[];
  category: string;
  color: string;
  professionalName: string;
  /** Valor pelo porte do pet, em centavos. */
  price: number;
};

/** Linha de atendimento. */
export function visitRow(db: Store, visit: Visit): VisitRow {
  const pet = db.c('pets').get(visit.petId);
  const customer = pet ? db.c('tutores').get(pet.customerId) : undefined;
  const services = visit.serviceIds.map((id) => db.c('servicos').get(id)).filter((s) => s !== undefined);
  return {
    ...visit,
    petName: pet?.name ?? '(excluído)',
    speciesId: pet?.speciesId ?? '',
    customerId: customer?.id ?? 0,
    customerName: customer?.name ?? '',
    serviceNames: services.map((s) => s.name),
    category: services[0]?.category ?? '',
    color: services[0]?.color ?? '#888888',
    professionalName: userName(db, visit.professionalId),
    price: services.reduce((sum, s) => sum + (pet ? s.prices[pet.size] : s.prices.M), 0),
  };
}

/** Caminho de categorias até a raiz ("Alimentação › Ração para cães › ..."). */
export function categoryPath(db: Store, categoryId: number): string[] {
  const names: string[] = [];
  let current = db.c('categorias').get(categoryId);
  for (let guard = 0; current && guard < 10; guard++) {
    names.unshift(current.name);
    current = current.parentId === null ? undefined : db.c('categorias').get(current.parentId);
  }
  return names;
}

/** Ids da categoria e de todas as descendentes. */
export function categoryAndDescendants(db: Store, categoryId: number): Set<number> {
  const ids = new Set([categoryId]);
  const all = db.c('categorias').all();
  for (let grew = true; grew; ) {
    grew = false;
    for (const c of all) if (c.parentId !== null && ids.has(c.parentId) && !ids.has(c.id)) ids.add(c.id), (grew = true);
  }
  return ids;
}

/** Situação do estoque. */
export type StockStatus = 'ok' | 'baixo' | 'zerado';

/** Situação de um nível de estoque. */
export function stockStatus(level: Pick<StockLevel, 'quantity' | 'minimum'>): StockStatus {
  return level.quantity <= 0 ? 'zerado' : level.quantity < level.minimum ? 'baixo' : 'ok';
}

/** Estoque de um produto numa unidade, ou somado nas unidades. */
export function stockOf(db: Store, product: Product, unitId?: number): { quantity: number; minimum: number } {
  const levels = db.c('estoque').by('productId', product.id).filter((l) => unitId === undefined || l.unitId === unitId);
  return { quantity: levels.reduce((s, l) => s + l.quantity, 0), minimum: levels.reduce((s, l) => s + l.minimum, 0) };
}

/** Produto com categoria e estoque. */
export type ProductRow = Product & { categoryName: string; categoryPath: string[]; supplierName: string; stock: number; minimum: number; stockStatus: StockStatus; imageUrl: string };

/** Linha de produto (estoque da unidade, ou de todas). */
export function productRow(db: Store, product: Product, unitId?: number): ProductRow {
  const path = categoryPath(db, product.categoryId);
  const stock = stockOf(db, product, unitId);
  return {
    ...product,
    categoryName: path.at(-1) ?? '',
    categoryPath: path,
    supplierName: db.c('fornecedores').get(product.supplierId)?.name ?? '',
    stock: stock.quantity,
    minimum: stock.minimum,
    stockStatus: stockStatus(stock),
    imageUrl: `img/produto/${product.id}.svg`,
  };
}

/** Venda com nomes e contagem de itens. */
export type SaleRow = Omit<Sale, 'items'> & { sellerName: string; customerName: string; unitName: string; itemCount: number; methods: string[] };

/** Linha de venda (sem os itens). */
export function saleRow(db: Store, sale: Sale): SaleRow {
  const { items, ...rest } = sale;
  return {
    ...rest,
    sellerName: userName(db, sale.sellerId),
    customerName: sale.customerId ? (db.c('tutores').get(sale.customerId)?.name ?? '') : '',
    unitName: db.c('unidades').get(sale.unitId)?.name ?? '',
    itemCount: items.reduce((s, i) => s + i.quantity, 0),
    methods: [...new Set(sale.payments.map((p) => p.method))],
  };
}

/** Nome do item de venda (produto ou serviço). */
export function itemName(db: Store, item: Sale['items'][number]): string {
  return item.kind === 'produto' ? (db.c('produtos').get(item.refId)?.name ?? '(produto excluído)') : (db.c('servicos').get(item.refId)?.name ?? '(serviço excluído)');
}
