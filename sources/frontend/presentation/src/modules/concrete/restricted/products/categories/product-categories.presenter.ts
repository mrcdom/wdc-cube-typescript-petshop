/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Presenter of `/store/products/categories`: edits the catalog model (the category tree, the
 * attributes of each one and the "is a" and "compatible with" relations) in a working copy, drawn
 * by the ontology editor, and saves the whole model. The focused category is an address parameter;
 * the positions of the concepts in the drawing are the reader's preference (local storage).
 *
 * Split: the operations on the model (`category-model`), the drawing (`category-graph`), the
 * preferences (`category-preferences`) and the API (`category-api`) are functions that RETURN values;
 * only this presenter keeps the model and writes to the scope.
 */
import { t } from '../../../../../i18n/i18n';
import { CubePresenter, untracked, type FlipIntent } from 'wdc-cube';
import { ApiError, type Category } from '../../../../../domain/index';
import type { RootPresenter } from '../../../../root.presenter';
import type { ProductsPresenter } from '../products.presenter';
import type { CategoryRow } from '../products.types';
import { ProductListKeys } from '../list/product-list.key';
import { fetchCategories, saveCategories } from './category-api';
import { buildCategoryGraph } from './category-graph';
import {
  canReparent,
  categoryIdOf,
  cleanCategoryName,
  findCategory,
  nextCategoryId,
  parseAttributes,
  removeCategory,
  replaceCategory,
  withoutRelation,
} from './category-model';
import { readGraphView, readPositions, writeGraphView, writePositions } from './category-preferences';
import { ProductCategoriesKeys } from './product-categories.key';
import { ProductCategoriesScope, RELATION_LABELS, type GraphView, type RelationKind } from './product-categories.scope';

/** Category model. */
export class ProductCategoriesPresenter extends CubePresenter<RootPresenter, ProductCategoriesScope> {
  private concept: ProductsPresenter | undefined;
  private pending = 0;
  // the working copy of the model and the server's counts
  private model: Category[] = [];
  private counts = new Map<number, number>();
  private loaded = false;
  // positions of the concepts in the drawing (the reader's preference)
  private readonly positions = readPositions();

  constructor(app: RootPresenter) {
    // outside the journal: see NEW_SCOPE_NOTE in modules/links.ts
    super(
      app,
      untracked(() => new ProductCategoriesScope()),
    );
  }

  override async applyParameters(intent: FlipIntent, initialization: boolean, _last: boolean): Promise<boolean> {
    const keys = new ProductCategoriesKeys(this.app, intent);
    // on every call: the level above decides the owner (and the slot, used straight from the keys) (rule 1)
    this.concept = keys.concept;
    if (initialization) {
      this.bindActions();
      this.scope.graphView = readGraphView();
    }

    this.scope.focus = keys.focus;
    if (this.loaded) this.showFocus();
    else this.scope.loading = true;
    keys.parentSlot(this.scope);
    if (!this.loaded) this.afterCommit(() => this.load());
    return true;
  }

  override publishParameters(intent: FlipIntent): void {
    const keys = new ProductCategoriesKeys(this.app, intent);
    keys.focus = this.scope.focus;
  }

  private bindActions(): void {
    const scope = this.scope;
    scope.onSelect = this.action(this.onSelect);
    scope.onSyncName = (name) => untracked(() => this.rename(scope.focus, name));
    scope.onSyncAttributes = (text) =>
      untracked(() => {
        const category = this.find(scope.focus);
        if (!category) return;
        const attributes = parseAttributes(text);
        if (attributes.join('\n') === category.attributes.join('\n')) return;
        this.replace({ ...category, attributes });
        scope.attributesText = attributes.join('\n');
        this.changed();
      });
    scope.onMoveConcept = (id, x, y) => {
      // the branch has calculated positions; only the whole catalog stores the reader's arrangement
      if (scope.graphView !== 'all') return;
      this.positions.set(id, { x, y });
      writePositions(this.positions);
    };
    scope.onPickParent = this.action(this.onPickParent);
    scope.onAddChild = this.action(this.onAddChild);
    scope.onAddRoot = this.action(this.onAddRoot);
    scope.onDelete = this.action(this.onDelete);
    scope.onRemoveRelation = this.action(this.onRemoveRelation);
    scope.onConnect = this.action(this.onConnect);
    scope.onRename = this.action(this.onRename);
    scope.onMenu = this.action(this.onMenu);
    scope.onGraphView = this.action(this.onGraphView);
    scope.onSave = this.action(this.onSave);
    scope.onDiscard = this.action(this.onDiscard);
    scope.onBack = this.action(this.onBack);
    scope.onShowProducts = this.action(this.onShowProducts);
  }

  // ------------------------------------------------------------ actions

  protected async onSelect(id: number | undefined): Promise<void> {
    if (id === this.scope.focus) return;
    this.focusOn(id);
  }

  protected async onPickParent(parentId: number | null): Promise<void> {
    const category = this.find(this.scope.focus);
    if (!category || category.parentId === parentId) return;
    if (!canReparent(this.model, category.id, parentId)) return; // no cycle
    this.replace({ ...category, parentId });
    this.changed();
  }

  protected async onAddChild(): Promise<void> {
    this.addCategory(this.scope.focus ?? null);
  }

  protected async onAddRoot(): Promise<void> {
    this.addCategory(null);
  }

  protected async onDelete(): Promise<void> {
    const category = this.find(this.scope.focus);
    if (!category || !this.scope.canDelete) return;
    this.model = removeCategory(this.model, category.id);
    this.changed();
    this.focusOn(category.parentId ?? undefined);
  }

  protected async onRemoveRelation(kind: RelationKind, targetId: number): Promise<void> {
    const category = this.find(this.scope.focus);
    if (!category) return;
    this.replace(withoutRelation(category, kind, targetId));
    this.changed();
  }

  protected async onConnect(fromId: string, toId: string): Promise<void> {
    const from = this.find(categoryIdOf(fromId));
    const to = this.find(categoryIdOf(toId));
    if (!from || !to || from.id === to.id) return;
    if (from.relations.some((r) => r.targetId === to.id)) {
      this.scope.notice = t('products.categories.alreadyRelated', { from: from.name, to: to.name });
      return;
    }
    this.replace({ ...from, relations: [...from.relations, { kind: 'compatible_with', targetId: to.id }] });
    this.scope.notice = t('products.categories.relationCreated', { from: from.name, relation: RELATION_LABELS.compatible_with, to: to.name });
    this.changed();
  }

  protected async onRename(elementId: string, label: string): Promise<void> {
    this.rename(categoryIdOf(elementId), label);
  }

  protected async onMenu(code: string, elementId: string): Promise<void> {
    const id = categoryIdOf(elementId);
    if (id === undefined || !this.find(id)) return;
    if (code === 'focus') this.focusOn(id);
    else if (code === 'add_child') this.addCategory(id);
    else if (code === 'products') await this.showProducts(id);
    else if (code === 'delete') {
      this.focusOn(id);
      if (this.scope.canDelete) await this.onDelete();
      else this.scope.notice = t('products.categories.cannotDelete', { name: this.find(id)!.name, hint: this.scope.deleteHint });
    }
  }

  protected async onGraphView(view: GraphView): Promise<void> {
    if (view === this.scope.graphView) return;
    this.scope.graphView = view;
    writeGraphView(view);
    this.showGraph();
  }

  protected async onSave(): Promise<void> {
    const invalid = this.model.find((c) => !c.name.trim());
    if (invalid) {
      this.scope.notice = t('products.categories.unnamed');
      this.focusOn(invalid.id);
      return;
    }
    this.scope.saving = true;
    try {
      await saveCategories(this.model);
      this.concept?.forget();
      this.show(await fetchCategories());
      this.scope.notice = t('products.categories.saved');
    } catch (caught) {
      if (caught instanceof ApiError && (caught.status === 409 || caught.status === 422 || caught.status === 400)) {
        this.scope.notice = caught.message;
      } else throw caught;
    } finally {
      this.scope.saving = false;
    }
  }

  protected async onDiscard(): Promise<void> {
    this.scope.notice = undefined;
    this.show(await fetchCategories());
  }

  protected async onBack(): Promise<void> {
    await new ProductListKeys(this.app).flip();
  }

  protected async onShowProducts(): Promise<void> {
    await this.showProducts(this.scope.focus);
  }

  // ------------------------------------------------------------ loading and drawing

  private load(): void {
    const token = ++this.pending;
    this.scope.loading = true;
    void this.deliver(
      fetchCategories(),
      (categories) => {
        if (token !== this.pending) return;
        this.show(categories);
        this.scope.loading = false;
      },
      (caught) => {
        if (token !== this.pending) return;
        this.scope.loading = false;
        this.scope.error = t('products.categories.loadFailed');
        this.app.unexpected(t('products.categories.loadFailed'), caught);
      },
    );
  }

  /** The server's model becomes the working copy. */
  private show(categories: CategoryRow[]): void {
    this.model = categories.map(({ productCount: _count, ...category }) => ({ ...category, relations: [...category.relations] }));
    this.counts = new Map(categories.map((c) => [c.id, c.productCount]));
    this.loaded = true;
    this.scope.dirty = false;
    this.showItems();
    this.showFocus();
  }

  private showItems(): void {
    this.scope.items = this.model.map((c) => {
      const count = this.counts.get(c.id) ?? 0;
      return { id: c.id, parentId: c.parentId, name: c.name, count, label: `${c.name} (${count})` };
    });
  }

  /** The form and the graph of the focused category. */
  private showFocus(): void {
    const scope = this.scope;
    const category = this.find(scope.focus);
    scope.name = category?.name ?? '';
    scope.attributesText = category?.attributes.join('\n') ?? '';
    scope.parentId = category?.parentId ?? null;
    scope.focusCount = category ? (this.counts.get(category.id) ?? 0) : 0;
    scope.focusHasChildren = !!category && this.model.some((c) => c.parentId === category.id);
    scope.relations = (category?.relations ?? []).map((r) => ({
      kind: r.kind,
      targetId: r.targetId,
      label: `${RELATION_LABELS[r.kind]} ${this.find(r.targetId)?.name ?? `#${r.targetId}`}`,
    }));
    this.showGraph();
  }

  private showGraph(): void {
    const graph = buildCategoryGraph(this.model, this.scope.focus, this.scope.graphView, this.positions);
    // the same drawing is not redone (the editor would lose what the user arranged)
    if (JSON.stringify(graph) !== JSON.stringify(this.scope.graph)) this.scope.graph = graph;
  }

  // ------------------------------------------------------------ support

  private focusOn(id: number | undefined): void {
    this.scope.focus = id;
    this.showFocus();
    this.updateHistory(); // same place: the focused category is a parameter
  }

  private addCategory(parentId: number | null): void {
    const id = nextCategoryId(this.model);
    this.model = [...this.model, { id, parentId, name: t('products.categories.newCategory'), attributes: [], relations: [] }];
    this.counts.set(id, 0);
    this.changed();
    this.focusOn(id);
  }

  private rename(id: number | undefined, label: string): void {
    const category = this.find(id);
    const name = cleanCategoryName(label);
    if (!category || !name || name === category.name) return;
    this.replace({ ...category, name });
    if (id === this.scope.focus) this.scope.name = name;
    this.changed();
  }

  private find(id: number | null | undefined): Category | undefined {
    return findCategory(this.model, id);
  }

  private replace(category: Category): void {
    this.model = replaceCategory(this.model, category);
  }

  /** The model changed: marks, redraws the tree and the focus. */
  private changed(): void {
    this.scope.dirty = true;
    this.showItems();
    this.showFocus();
  }

  private async showProducts(id: number | undefined): Promise<void> {
    const keys = new ProductListKeys(this.app); // from the state: the other filters go along
    keys.category = id;
    keys.page = 1;
    await keys.flip();
  }
}
