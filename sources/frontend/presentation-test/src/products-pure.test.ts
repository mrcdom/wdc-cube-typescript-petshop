/*
 * The pure functions extracted from the product presenters: the category model and graph, the
 * stored preferences and the product record calculations.
 */
import {
  buildCategoryGraph,
  canReparent,
  categoryIdOf,
  categoryOptions,
  cleanCategoryName,
  conceptId,
  descendantsOf,
  draftOf,
  emptyForm,
  findCategory,
  formChanged,
  formOf,
  levelRows,
  nextCategoryId,
  parseAttributes,
  parseGraphView,
  parsePositions,
  removeCategory,
  replaceCategory,
  supplierOptions,
  withoutRelation,
} from 'petshop-frontend-presentation/products';
import type { Category } from 'petshop-shared-api';
import { describe, expect, it } from 'vitest';
import { CATEGORIES, productDetail } from './catalog.fixture';

const MODEL: Category[] = CATEGORIES.map(({ productCount: _count, ...c }) => c);

describe('category model', () => {
  it('drawing ids', () => {
    expect(conceptId(12)).toBe('c12');
    expect([categoryIdOf('c12'), categoryIdOf('12'), categoryIdOf('cx'), categoryIdOf('0')]).toEqual([12, undefined, undefined, undefined]);
  });

  it('lookup, replace and next id', () => {
    expect(findCategory(MODEL, 3)?.name).toBe('Petiscos');
    expect([findCategory(MODEL, null), findCategory(MODEL, undefined), findCategory(MODEL, 99)]).toEqual([undefined, undefined, undefined]);
    const renamed = replaceCategory(MODEL, { ...MODEL[1]!, name: 'Ração' });
    expect(renamed.map((c) => c.name)).toEqual(['Alimentação', 'Ração', 'Petiscos', 'Brinquedos']);
    expect(MODEL[1]!.name).toBe('Ração para cães'); // the original does not change
    expect(nextCategoryId(MODEL)).toBe(5);
    expect(nextCategoryId([])).toBe(1);
  });

  it('descendants and cycle', () => {
    const deep = [...MODEL, { id: 5, parentId: 2, name: 'Filhotes', attributes: [], relations: [] }];
    expect([...descendantsOf(deep, 1)].sort((a, b) => a - b)).toEqual([2, 3, 5]);
    expect(descendantsOf(deep, 4).size).toBe(0);
    expect(canReparent(deep, 1, 5)).toBe(false); // the grandmother cannot go under the granddaughter
    expect(canReparent(deep, 5, 4)).toBe(true);
    expect(canReparent(deep, 1, null)).toBe(true);
  });

  it('deleting takes along the relations that pointed to the category', () => {
    const left = removeCategory(MODEL, 2);
    expect(left.map((c) => c.id)).toEqual([1, 3, 4]);
    expect(findCategory(left, 3)!.relations).toEqual([]);
  });

  it('removes a relation', () => {
    expect(withoutRelation(MODEL[2]!, 'compatible_with', 2).relations).toEqual([]);
    expect(withoutRelation(MODEL[2]!, 'is_a', 2).relations).toHaveLength(1);
  });

  it('typed attributes and name', () => {
    expect(parseAttributes(' Porte \n\nPorte\nIdade ')).toEqual(['Porte', 'Idade']);
    expect(parseAttributes(Array.from({ length: 30 }, (_, i) => `a${i}`).join('\n'))).toHaveLength(20);
    expect(cleanCategoryName('  Areia  ')).toBe('Areia');
    expect(cleanCategoryName('x'.repeat(80))).toHaveLength(60);
  });
});

describe('category graph', () => {
  it('no focus: the top-level ones, with attributes', () => {
    const graph = buildCategoryGraph(MODEL, undefined, 'branch', new Map());
    expect(graph.concepts.map((c) => [c.id, c.x, c.y, c.attributes])).toEqual([
      ['c1', 20, 30, ['Espécie']],
      ['c4', 225, 30, []],
    ]);
    expect(graph.relations).toEqual([]);
    expect(graph.positioned).toBe(true);
  });

  it('in the branch: parent, focus, children and relation targets', () => {
    const graph = buildCategoryGraph(MODEL, 3, 'branch', new Map());
    expect(graph.concepts.map((c) => c.id)).toEqual(['c1', 'c2', 'c3']);
    const focus = graph.concepts.find((c) => c.id === 'c3')!;
    expect([focus.x, focus.y]).toEqual([20, 140]);
    expect(graph.concepts.find((c) => c.id === 'c1')!.attributes).toEqual([]); // only the focus shows them
    expect(graph.concepts.find((c) => c.id === 'c2')!).toMatchObject({ x: 340, y: 140 });
    expect(graph.relations.map((r) => [r.from, r.to])).toEqual([
      ['c1', 'c2'],
      ['c1', 'c3'],
      ['c3', 'c2'],
    ]);
  });

  it('whole catalog: stored positions and whether all are there', () => {
    const some = new Map([['c1', { x: 5, y: 6 }]]);
    const graph = buildCategoryGraph(MODEL, 1, 'all', some);
    expect(graph.concepts).toHaveLength(4);
    expect(graph.concepts[0]).toMatchObject({ x: 5, y: 6, attributes: ['Espécie'] });
    expect(graph.concepts[1]).toMatchObject({ x: 0, y: 0, attributes: ['Porte'] });
    expect(graph.positioned).toBe(false);
    const all = new Map(MODEL.map((c) => [conceptId(c.id), { x: c.id, y: c.id }]));
    expect(buildCategoryGraph(MODEL, undefined, 'all', all).positioned).toBe(true);
  });
});

describe('category editor preferences', () => {
  it('graph view', () => {
    expect([parseGraphView('all'), parseGraphView('branch'), parseGraphView('x'), parseGraphView(null)]).toEqual(['all', 'branch', 'branch', 'branch']);
  });

  it('positions: garbage stays out', () => {
    expect(parsePositions('[["c1",{"x":1,"y":2}],["c2",{"x":"a","y":2}],[3,{"x":1,"y":1}],"x"]')).toEqual(new Map([['c1', { x: 1, y: 2 }]]));
    expect(parsePositions('{}').size).toBe(0);
    expect(parsePositions('not json').size).toBe(0);
    expect(parsePositions(null).size).toBe(0);
  });
});

describe('product record', () => {
  it('form from the server, empty, and whether it changed', () => {
    const form = formOf(productDetail(2));
    expect(form).toEqual({ name: 'Produto 2', ean: '', priceText: '20.00', costText: '12.00', tagsText: 'caes', active: true, categoryId: 2, supplierId: 7 });
    expect(emptyForm()).toMatchObject({ name: '', active: true, categoryId: undefined });
    expect(formChanged(form, { ...form })).toBe(false);
    expect(formChanged(form, { ...form, priceText: '21.00' })).toBe(true);
  });

  it('draft: only with the valid fields', () => {
    const form = { ...formOf(productDetail(2)), name: '  Ração  ', tagsText: 'caes, premium' };
    expect(draftOf(form)).toEqual({ name: 'Ração', ean: '', categoryId: 2, supplierId: 7, tags: ['caes', 'premium'], price: 2000, cost: 1200, active: true });
    expect(draftOf({ ...form, name: ' ' })).toBeUndefined();
    expect(draftOf({ ...form, priceText: 'x' })).toBeUndefined();
    expect(draftOf({ ...form, ean: '123' })).toBeUndefined();
    expect(draftOf({ ...form, categoryId: undefined })).toBeUndefined();
    expect(draftOf(emptyForm())).toBeUndefined();
  });

  it('stock per unit: empty batch and expiry become a dash', () => {
    const rows = levelRows(productDetail(1));
    expect(rows.map((r) => [r.unitName, r.batch, r.expires === '—'])).toEqual([
      ['São Paulo', 'L1', false],
      ['Campinas', '—', true],
    ]);
  });

  it('options: only leaf categories, with the path, in order', () => {
    const options = categoryOptions(CATEGORIES, (a, b) => a.localeCompare(b));
    expect(options).toEqual([
      { id: 3, label: 'Alimentação › Petiscos' },
      { id: 2, label: 'Alimentação › Ração para cães' },
      { id: 4, label: 'Brinquedos' },
    ]);
    expect(supplierOptions([{ id: 7, name: 'Casa Aurora' }])).toEqual([{ id: 7, label: 'Casa Aurora' }]);
  });
});
