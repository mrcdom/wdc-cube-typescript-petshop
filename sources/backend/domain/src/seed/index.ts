/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * A base inteira, gerada de forma determinística a partir da semente e da data-âncora: mesma âncora,
 * mesmos dados.
 */
import type { Customer, Pet } from 'petshop-shared-api';
import { dayNumber } from '../util/dates';
import type { SeedData } from '../data/schema';
import type { CustomerSituation } from 'petshop-shared-api';
import { generateCampaigns } from './campaigns';
import {
  generateCategories,
  generateOrders,
  generateProducts,
  generateStock,
  generateSuppliers,
  popularity,
  stripLeaf,
  type CategorySeed,
} from './catalog/index';
import { seedContext, SEED } from './context';
import { generateCustomers, generatePets, generateVaccines } from './customers';
import { generateSales } from './sales';
import { generateServices, generateVisits } from './schedule';
import { BREED_RECORDS, SPECIES_RECORDS } from './taxonomy';
import { unitsFor } from './units';
import { USERS } from './users';

/** Dias sem atendimento nem compra para o tutor ser "inativo". */
export const INACTIVE_AFTER_DAYS = 90;

/**
 * Situação de um tutor pelo saldo e pelo dia da última atividade (`undefined` = nunca). O cadastro conta como
 * atividade: um tutor recém-cadastrado é ativo, não "inativo" por ainda não ter atendimento nem compra.
 */
export function situationFrom(balance: number, lastActivityDay: number | undefined, todayDay: number, createdDay?: number): CustomerSituation {
  if (balance < 0) return 'debtor';
  const last = Math.max(lastActivityDay ?? -Infinity, createdDay ?? -Infinity);
  return todayDay - last <= INACTIVE_AFTER_DAYS ? 'active' : 'inactive';
}

/** Gera a base para a data-âncora (`AAAA-MM-DD`). */
export function generate(anchor: string, seed = SEED): SeedData {
  const ctx = seedContext(anchor, seed);
  const units = unitsFor(anchor);
  const users = USERS.map((u) => ({ ...u, unitIds: [...u.unitIds] }));
  const customers = generateCustomers(ctx);
  const pets = generatePets(ctx, customers);
  const vaccines = generateVaccines(ctx, pets);
  const services = generateServices();
  const { visits, notes } = generateVisits(ctx, units, users, services, customers, pets);
  const categories = generateCategories() as CategorySeed[];
  const roots = categories.filter((c) => c.parentId === null).map((c) => c.id);
  const { suppliers, specialties } = generateSuppliers(ctx, roots);
  const products = generateProducts(ctx, categories, specialties);
  const pop = popularity(ctx, products);
  const stock = generateStock(ctx, units, products, categories, pop);
  const { orders, movements } = generateOrders(ctx, units, users, suppliers, products);
  const { sales, cash } = generateSales(ctx, units, users, customers, products, services, pop);

  // última atividade de cada tutor (atendimento ou compra), para a situação e o público das campanhas
  const todayDay = dayNumber(anchor);
  const ownerOf = new Map(pets.map((p) => [p.id, p.customerId]));
  const last = new Map<number, number>();
  const touch = (customerId: number, day: number) => {
    if (day <= todayDay && day > (last.get(customerId) ?? -Infinity)) last.set(customerId, day);
  };
  for (const v of visits) if (v.status !== 'cancelled') touch(ownerOf.get(v.petId)!, dayNumber(v.start));
  for (const s of sales) if (s.customerId) touch(s.customerId, dayNumber(s.at));
  const petsByCustomer = new Map<number, Pet[]>();
  for (const p of pets) petsByCustomer.set(p.customerId, [...(petsByCustomer.get(p.customerId) ?? []), p]);
  const campaigns = generateCampaigns(
    customers,
    (id) => petsByCustomer.get(id) ?? [],
    (c: Customer) => situationFrom(c.balance, last.get(c.id), todayDay, dayNumber(c.createdAt)),
  );

  return {
    units: units,
    users: users,
    passwords: [],
    species: SPECIES_RECORDS(),
    breeds: BREED_RECORDS(),
    customers: customers,
    pets,
    vaccines: vaccines,
    medical_notes: notes,
    services: services,
    visits: visits,
    categories: stripLeaf(categories),
    suppliers: suppliers,
    products: products,
    stock_levels: stock,
    stock_movements: movements,
    purchase_orders: orders,
    sales: sales,
    cash_registers: cash,
    campaigns: campaigns,
    files: [],
  };
}

export { SEED, SEED_VERSION } from './context';
