/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The working copy of the category model that `ProductCategoriesPresenter` edits: the categories as the server sent
 * them (without the counts), the server's product counts, and what the tree and the focused category's form show of
 * them. It keeps the model and answers values; it does not touch the scope (whoever writes them is the presenter). The
 * operations themselves are `category-model`'s.
 */
import type { Category } from '../../../../../domain/index';
import type { CategoryRow } from '../products.types';
import { cleanCategoryName, findCategory, nextCategoryId, parseAttributes, removeCategory, replaceCategory } from './category-model';
import { RELATION_LABELS, type CategoryItem, type RelationItem } from './product-categories.scope';

/** What the form shows of the focused category. */
export interface CategoryFocus {
  name: string;
  attributesText: string;
  parentId: number | null;
  /** Products of the category (the server's count). */
  focusCount: number;
  focusHasChildren: boolean;
  relations: RelationItem[];
}

/** The working copy of the model and the server's counts. */
export class CategoryWorkingCopy {
  model: Category[] = [];
  private counts = new Map<number, number>();
  /** Whether the server's model came. */
  loaded = false;

  /** The server's model becomes the working copy. */
  load(categories: CategoryRow[]): void {
    this.model = categories.map(({ productCount: _count, ...category }) => ({ ...category, relations: [...category.relations] }));
    this.counts = new Map(categories.map((c) => [c.id, c.productCount]));
    this.loaded = true;
  }

  find(id: number | null | undefined): Category | undefined {
    return findCategory(this.model, id);
  }

  replace(category: Category): void {
    this.model = replaceCategory(this.model, category);
  }

  /** Adds a category under `parentId` (`null`: a root), with no products; its id. */
  add(parentId: number | null, name: string): number {
    const id = nextCategoryId(this.model);
    this.model = [...this.model, { id, parentId, name, attributes: [], relations: [] }];
    this.counts.set(id, 0);
    return id;
  }

  remove(id: number): void {
    this.model = removeCategory(this.model, id);
  }

  /** Sets the attributes typed for `id` (one per line); them, or `undefined` when nothing changed. */
  setAttributes(id: number | undefined, text: string): string[] | undefined {
    const category = this.find(id);
    if (!category) return undefined;
    const attributes = parseAttributes(text);
    if (attributes.join('\n') === category.attributes.join('\n')) return undefined;
    this.replace({ ...category, attributes });
    return attributes;
  }

  /** Renames `id` with the label typed; the name, or `undefined` when nothing changed (an empty name changes nothing). */
  rename(id: number | undefined, label: string): string | undefined {
    const category = this.find(id);
    const name = cleanCategoryName(label);
    if (!category || !name || name === category.name) return undefined;
    this.replace({ ...category, name });
    return name;
  }

  /** The tree's items, with their counts. */
  items(): CategoryItem[] {
    return this.model.map((c) => {
      const count = this.counts.get(c.id) ?? 0;
      return { id: c.id, parentId: c.parentId, name: c.name, count, label: `${c.name} (${count})` };
    });
  }

  /** What the form shows of the category `focus` (empty without one). */
  focusOf(focus: number | undefined): CategoryFocus {
    const category = this.find(focus);
    return {
      name: category?.name ?? '',
      attributesText: category?.attributes.join('\n') ?? '',
      parentId: category?.parentId ?? null,
      focusCount: category ? (this.counts.get(category.id) ?? 0) : 0,
      focusHasChildren: !!category && this.model.some((c) => c.parentId === category.id),
      relations: (category?.relations ?? []).map((r) => ({
        kind: r.kind,
        targetId: r.targetId,
        label: `${RELATION_LABELS[r.kind]} ${this.find(r.targetId)?.name ?? `#${r.targetId}`}`,
      })),
    };
  }
}
