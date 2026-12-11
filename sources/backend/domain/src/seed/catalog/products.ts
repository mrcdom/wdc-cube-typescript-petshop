/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { Category, Product } from 'petshop-shared-api';
import type { WithTranslations } from '../../repo/localized';
import { randomEan } from '../../util/text';
import type { SeedContext } from '../context';
import { BRANDS } from '../names';
import { columns, compose } from '../text';
import type { Text } from '../../repo/translated_text';
import type { CategorySeed } from './categories';

/** Count for the medium scale. */
export const PRODUCT_COUNT = 5000;

/** Generates the products in the leaf categories. */
export function generateProducts(ctx: SeedContext, categories: readonly CategorySeed[], specialties: Map<number, number[]>): Product[] {
  const rng = ctx.rng('produtos');
  const leaves = categories.filter((c) => c.leaf);
  const rootOf = (category: Category): number => {
    let current = category;
    while (current.parentId !== null) current = categories[current.parentId - 1]!;
    return current.id;
  };
  const suppliersByRoot = new Map<number, number[]>();
  for (const [supplierId, roots] of specialties) for (const root of roots) suppliersByRoot.set(root, [...(suppliersByRoot.get(root) ?? []), supplierId]);
  const allSuppliers = [...specialties.keys()];
  const leafWeights = leaves.map((leaf) => [leaf, leaf.leaf!.weight ?? 2] as const);
  const names = new Set<string>();
  const products: WithTranslations<Product, 'name' | 'line'>[] = [];
  for (let id = 1; id <= PRODUCT_COUNT; id++) {
    const category = rng.weighted(leafWeights);
    const leaf = category.leaf!;
    let name: Text;
    let line: Text;
    let tries = 0;
    // the brand (a proper name) is the same in every language; in English it comes first ("Vitalis Puppy Food")
    do {
      const noun = rng.pick(leaf.nouns);
      const brand = rng.pick(BRANDS);
      line = compose((l) => (l === 'en' ? `${brand} ${noun.en}` : `${noun[l]} ${brand}`));
      const variant = rng.pick(leaf.variants);
      const size = rng.pick(leaf.sizes);
      const base = line;
      name = compose((l) => `${base[l]} ${variant[l]} ${size[l]}`);
    } while (names.has(name.pt) && ++tries < 50);
    if (names.has(name.pt)) {
      const repeated = name;
      name = compose((l) => `${repeated[l]} (${id})`);
    }
    names.add(name.pt);
    const [min, max] = leaf.price;
    const price = Math.round((min + (max - min) * rng.next() ** 1.7) / 100) * 100 - 10;
    const tags = [...leaf.tags.filter((t) => leaf.tags.length === 1 || rng.chance(0.7))];
    if (!tags.length) tags.push(leaf.tags[0]!);
    for (const [tag, p] of [
      ['premium', 0.18],
      ['super-premium', 0.06],
      ['natural', 0.1],
      ['hipoalergenico', 0.05],
      ['grain-free', 0.04],
      ['sem-corantes', 0.08],
      ['promocao', 0.1],
      ['lancamento', 0.06],
      ['importado', 0.07],
      ['eco', 0.05],
    ] as const) {
      if (rng.chance(p)) tags.push(tag);
    }
    const suppliers = suppliersByRoot.get(rootOf(category)) ?? allSuppliers;
    products.push({
      id,
      sku: `PC-${String(id).padStart(5, '0')}`,
      ean: randomEan(rng),
      ...columns('name', name),
      ...columns('line', line),
      categoryId: category.id,
      tags,
      price,
      cost: Math.round((price * (0.52 + rng.next() * 0.18)) / 10) * 10,
      supplierId: rng.pick(suppliers),
      active: rng.chance(0.96),
    });
  }
  return products;
}

/** Popularity (0 to 1) of each product: a few sell a lot. */
export function popularity(ctx: SeedContext, products: readonly Product[]): Float64Array {
  const rng = ctx.rng('popularidade');
  const values = new Float64Array(products.length + 1);
  for (const product of products) values[product.id] = product.active ? rng.next() ** 4 : 0;
  return values;
}
