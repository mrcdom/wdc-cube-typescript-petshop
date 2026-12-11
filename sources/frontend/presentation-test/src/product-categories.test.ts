/*
 * Products (batch C): the category model.
 */
import { ProductCategoriesScope, ProductListScope } from 'petshop-frontend-presentation/products';
import { CategoryUpdate, type Category } from 'petshop-shared-api';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CATEGORIES, mockProducts } from './catalog.fixture';
import { mockAction, screenOf, sessionOf, startPetshop } from './harness';

afterEach(() => vi.restoreAllMocks());

const start = (location: string) => startPetshop(location, { session: sessionOf('manager') });
describe('category model', () => {
  it('cold start with focus: form and graph of the branch; linking two concepts creates the relation', async () => {
    mockProducts();
    const save = mockAction(CategoryUpdate, (action) => ({ categories: [...(action.body as Category[])] }));
    const h = await start('/store/products/categories?pca=2');
    const scope = screenOf(h) as ProductCategoriesScope;
    expect(scope).toBeInstanceOf(ProductCategoriesScope);
    expect(scope.name).toBe('Ração para cães');
    expect(scope.focusLabel).toBe('Ração para cães · 2 produtos');
    expect(scope.graph.concepts.map((c) => c.id).sort()).toEqual(['c1', 'c2']);
    expect(scope.canDelete).toBe(false);

    await scope.onConnect('c2', 'c4');
    await h.settle();
    expect(scope.dirty).toBe(true);
    expect(scope.relations.map((r) => r.label)).toEqual(['compatível com Brinquedos']);
    expect(scope.graph.relations).toContainEqual({ from: 'c2', to: 'c4', label: 'compatível com' });

    scope.onSyncName('Rações caninas');
    expect(scope.items.find((i) => i.id === 2)!.label).toBe('Rações caninas (2)');

    await scope.onSave();
    await h.settle();
    expect(save).toHaveBeenCalledWith(
      expect.objectContaining({
        body: expect.arrayContaining([expect.objectContaining({ id: 2, name: 'Rações caninas', relations: [{ kind: 'compatible_with', targetId: 4 }] })]),
      }),
    );
    h.release();
  });

  it('a new subcategory becomes the focus (in the address); deleting goes back to the parent', async () => {
    mockProducts();
    const h = await start('/store/products/categories?pca=4');
    const scope = screenOf(h) as ProductCategoriesScope;
    await scope.onAddChild();
    await h.settle();
    expect(h.history.token).toBe(`/store/products/categories?pca=${CATEGORIES.length + 1}`);
    expect(scope.parentId).toBe(4);
    expect(scope.canDelete).toBe(true);
    await scope.onDelete();
    await h.settle();
    expect(h.history.token).toBe('/store/products/categories?pca=4');
    expect(scope.items).toHaveLength(CATEGORIES.length);
    h.release();
  });

  it('viewing the products leads to the list filtered by the category', async () => {
    mockProducts();
    const h = await start('/store/products/categories?pca=3');
    await (screenOf(h) as ProductCategoriesScope).onShowProducts();
    await h.settle();
    expect(h.history.token).toBe('/store/products/list?prb=3');
    expect(screenOf(h)).toBeInstanceOf(ProductListScope);
    h.release();
  });
});
