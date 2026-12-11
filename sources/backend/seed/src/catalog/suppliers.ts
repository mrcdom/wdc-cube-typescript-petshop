/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { Supplier } from 'petshop-shared-api';
import { normalize } from 'petshop-backend-domain/util/text';
import { randomCnpj } from '../documents';
import type { SeedContext } from '../context';
import { FIRST_NAMES_F, FIRST_NAMES_M, LAST_NAMES, SUPPLIER_CORES, SUPPLIER_PREFIXES } from '../names';

/** Count for the medium scale. */
export const SUPPLIER_COUNT = 80;

/** Generates the suppliers, each with 1 or 2 root specialty categories. */
export function generateSuppliers(ctx: SeedContext, roots: readonly number[]): { suppliers: Supplier[]; specialties: Map<number, number[]> } {
  const rng = ctx.rng('fornecedores');
  const suppliers: Supplier[] = [];
  const specialties = new Map<number, number[]>();
  const names = new Set<string>();
  for (let id = 1; id <= SUPPLIER_COUNT; id++) {
    let name: string;
    do name = `${rng.pick(SUPPLIER_PREFIXES)} ${rng.pick(SUPPLIER_CORES)} ${rng.pick(['Ltda', 'S.A.', 'Eireli', 'Ltda ME'])}`;
    while (names.has(name));
    names.add(name);
    const slug = normalize(name.split(' ')[1]!).replace(/[^a-z]/g, '');
    const contacts = Array.from({ length: rng.int(1, 3) }, () => {
      const first = rng.pick(rng.chance(0.5) ? FIRST_NAMES_F : FIRST_NAMES_M);
      return {
        name: `${first} ${rng.pick(LAST_NAMES)}`,
        phone: `${rng.pick(['11', '19', '41', '31', '21', '51'])}3${rng.digits(7)}`,
        email: `${normalize(first).replace(/[^a-z]/g, '')}@${slug}${id}.example`,
      };
    });
    suppliers.push({ id, name, cnpj: randomCnpj(rng), contacts, leadDays: rng.pick([2, 3, 5, 7, 10, 15]) });
    specialties.set(id, rng.sample(roots, rng.int(1, 2)));
  }
  return { suppliers, specialties };
}
