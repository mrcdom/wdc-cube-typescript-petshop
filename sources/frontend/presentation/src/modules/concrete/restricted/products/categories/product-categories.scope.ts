/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Scope of `/store/products/categories`: the catalog model (categories, attributes and relations) being
 * edited, the graph the ontology editor draws and the form of the focused category.
 */
import { t } from '../../../../../i18n/i18n';
import { Observable, observe, Scope } from 'wdc-cube';
import { formatQuantity } from '../catalog-format';

/** Kinds of relation between categories (besides "contains", which is the tree). */
export const RELATION_LABELS = {
  get is_a(): string {
    return t('products.categories.relations.is_a');
  },
  get compatible_with(): string {
    return t('products.categories.relations.compatible_with');
  },
};

/** Relation kind. */
export type RelationKind = keyof typeof RELATION_LABELS;

/** A category in the tree. */
export interface CategoryItem {
  id: number;
  parentId: number | null;
  name: string;
  /** Products of the category and its descendants. */
  count: number;
  /** Tree label ("Banho (214)"). */
  label: string;
}

/** A graph concept, with the stored position (or without, for the layout to decide). */
export interface GraphConcept {
  id: string;
  name: string;
  /** Top-level category (drawn as a keyword). */
  root: boolean;
  x: number;
  y: number;
  /** Attributes of the category (properties of the concept). */
  attributes: string[];
}

/** A graph link. */
export interface GraphRelation {
  from: string;
  to: string;
  label: string;
}

/** The graph the editor draws (replaced whole when the model changes). */
export interface CategoryGraph {
  concepts: GraphConcept[];
  relations: GraphRelation[];
  /** There are stored positions for all (otherwise, the editor arranges them as a tree). */
  positioned: boolean;
}

/** A relation of the focused category, for the list. */
export interface RelationItem {
  kind: RelationKind;
  targetId: number;
  label: string;
}

/** What the graph shows. */
export const GRAPH_VIEWS = ['branch', 'all'] as const;

/** What the graph shows. */
export type GraphView = (typeof GRAPH_VIEWS)[number];

/** Category model screen. */
@Observable
export class ProductCategoriesScope extends Scope {
  @observe() loading = false;
  @observe() saving = false;
  @observe() error?: string;
  /** Notice of the last save (stays, even if a flip fails: rule 18). */
  @observe({ kept: true }) notice?: string;
  /** There are unsaved changes. */
  @observe() dirty = false;

  /** The category tree (of the model being edited). */
  @observe() items: CategoryItem[] = [];
  /** Focused category (from the address). */
  @observe() focus?: number;
  /** The editor's graph. */
  @observe() graph: CategoryGraph = { concepts: [], relations: [], positioned: true };
  /** Graph of the focused category's branch or of the whole catalog (the reader's preference). */
  @observe() graphView: GraphView = 'branch';

  // form of the focused category (mirrors)
  @observe() name = '';
  @observe() attributesText = '';
  @observe() parentId: number | null = null;
  @observe() relations: RelationItem[] = [];
  /** Products of the focused category. */
  @observe() focusCount = 0;
  @observe() focusHasChildren = false;

  onSelect = Scope.ASYNC_ACTION_ONE<number | undefined>();
  onSyncName = Scope.SYNC_ACTION_STRING;
  onSyncAttributes = Scope.SYNC_ACTION_STRING;
  /** Changes the parent category of the focused one (`null` = top level). */
  onPickParent = Scope.ASYNC_ACTION_ONE<number | null>();
  onAddChild = Scope.ASYNC_ACTION;
  onAddRoot = Scope.ASYNC_ACTION;
  onDelete = Scope.ASYNC_ACTION;
  onRemoveRelation = Scope.ASYNC_ACTION_TWO<RelationKind, number>();
  /** The user linked two concepts in the graph: it becomes "compatible with". */
  onConnect = Scope.ASYNC_ACTION_TWO<string, string>();
  /** The user renamed a concept in the graph. */
  onRename = Scope.ASYNC_ACTION_TWO<string, string>();
  /** A concept moved (stored as the reader's preference). */
  onMoveConcept = Scope.SYNC_ACTION_THREE<string, number, number>();
  /** Option of a concept's context menu (`focus`, `add_child`, `delete`, `products`). */
  onMenu = Scope.ASYNC_ACTION_TWO<string, string>();
  onGraphView = Scope.ASYNC_ACTION_ONE<GraphView>();
  onSave = Scope.ASYNC_ACTION;
  onDiscard = Scope.ASYNC_ACTION;
  onBack = Scope.ASYNC_ACTION;
  /** Goes to the list filtered by the focused category. */
  onShowProducts = Scope.ASYNC_ACTION;

  get hasFocus(): boolean {
    return this.focus !== undefined && this.items.some((item) => item.id === this.focus);
  }

  /** "Ração para cães · 812 produtos". */
  get focusLabel(): string {
    if (!this.hasFocus) return t('products.categories.noFocus');
    const count = t('products.count', { count: this.focusCount, qty: formatQuantity(this.focusCount) });
    return t('products.categories.focusLabel', { name: this.name || t('products.categories.noName'), count });
  }

  /** Only a category with no products and no subcategories leaves the model. */
  get canDelete(): boolean {
    return this.hasFocus && this.focusCount === 0 && !this.focusHasChildren;
  }

  get deleteHint(): string {
    if (!this.hasFocus) return '';
    if (this.focusCount > 0) return t('products.categories.hintProducts');
    if (this.focusHasChildren) return t('products.categories.hintChildren');
    return '';
  }

  /** The possible parents of the focused category (neither itself nor its descendants), with "top level". */
  get parentOptions(): { id: number | null; label: string }[] {
    const blocked = new Set<number>();
    if (this.focus !== undefined) {
      blocked.add(this.focus);
      for (let grew = true; grew;) {
        grew = false;
        for (const item of this.items) {
          if (item.parentId !== null && blocked.has(item.parentId) && !blocked.has(item.id)) {
            blocked.add(item.id);
            grew = true;
          }
        }
      }
    }
    return [
      { id: null, label: t('products.categories.topLevel') },
      ...this.items.filter((item) => !blocked.has(item.id)).map((item) => ({ id: item.id, label: this.pathOf(item.id) })),
    ];
  }

  get parentIndex(): number {
    return this.parentOptions.findIndex((option) => option.id === this.parentId);
  }

  /** Path from the root to the category ("Alimentação › Petiscos"). */
  pathOf(id: number): string {
    const names: string[] = [];
    let current = this.items.find((item) => item.id === id);
    for (let guard = 0; current && guard < 10; guard++) {
      names.unshift(current.name);
      const parentId = current.parentId;
      current = parentId === null ? undefined : this.items.find((item) => item.id === parentId);
    }
    return names.join(' › ');
  }
}
