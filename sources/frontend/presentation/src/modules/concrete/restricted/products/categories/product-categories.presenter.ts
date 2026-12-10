/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Presenter de `/loja/produtos/categorias`: edita o modelo do catálogo (a árvore de categorias, os
 * atributos de cada uma e as relações "é um" e "compatível com") numa cópia de trabalho, desenhada
 * pelo editor de ontologia, e grava o modelo inteiro. A categoria em foco é parâmetro do endereço;
 * as posições dos conceitos no desenho são preferência do leitor (armazenamento local).
 */
import { t } from '../../../../../i18n/i18n';
import { CubePresenter, untracked, type FlipIntent } from 'wdc-cube';
import { ApiError, type Category } from '../../../../../domain/index';
import { apiSession, readStored, writeStored } from '../../../../../infra/index';
import { CategoryQuery, CategoryUpdate } from 'petshop-shared-api';
import type { RootPresenter } from '../../../../root.presenter';
import type { ProductsPresenter } from '../products.presenter';
import type { CategoryRow } from '../products.types';
import { ProductListKeys } from '../list/product-list.key';
import { ProductCategoriesKeys } from './product-categories.key';
import { GRAPH_VIEWS, ProductCategoriesScope, RELATION_LABELS, type CategoryGraph, type GraphView, type RelationKind } from './product-categories.scope';

const POSITIONS_KEY = 'petshop:categorias:posicoes';

/**
 * Id do conceito no desenho: `c` + id da categoria. Só o número colidiria com as células "0" e "1"
 * que o maxGraph reserva (raiz e camada).
 */
const conceptId = (id: number) => `c${id}`;

/** O id da categoria de um conceito (`c12` → 12), ou `undefined`. */
const categoryIdOf = (concept: string) => (/^c\d+$/.test(concept) ? Number(concept.slice(1)) : undefined);
const VIEW_KEY = 'petshop:categorias:grafo';

/** Modelo de categorias. */
export class ProductCategoriesPresenter extends CubePresenter<RootPresenter, ProductCategoriesScope> {
  private concept: ProductsPresenter | undefined;
  private pending = 0;
  // a cópia de trabalho do modelo e as contagens do servidor
  private model: Category[] = [];
  private counts = new Map<number, number>();
  private loaded = false;
  // posições dos conceitos no desenho (preferência do leitor)
  private readonly positions = readPositions();

  constructor(app: RootPresenter) {
    // fora do diário: ver NEW_SCOPE_NOTE em modules/links.ts
    super(
      app,
      untracked(() => new ProductCategoriesScope()),
    );
  }

  override async applyParameters(intent: FlipIntent, initialization: boolean, _last: boolean): Promise<boolean> {
    const keys = new ProductCategoriesKeys(this.app, intent);
    // em toda chamada: quem decide o dono (e o slot, usado direto das keys) é o nível de cima (regra 1)
    this.concept = keys.concept;
    if (initialization) {
      this.bindActions();
      const view = readStored('local', VIEW_KEY);
      this.scope.graphView = (GRAPH_VIEWS as readonly string[]).includes(view ?? '') ? (view as GraphView) : 'ramo';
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
        const attributes = [
          ...new Set(
            text
              .split('\n')
              .map((line) => line.trim())
              .filter(Boolean),
          ),
        ].slice(0, 20);
        if (attributes.join('\n') === category.attributes.join('\n')) return;
        this.replace({ ...category, attributes });
        scope.attributesText = attributes.join('\n');
        this.changed();
      });
    scope.onMoveConcept = (id, x, y) => {
      // o ramo tem posições calculadas; só o catálogo inteiro guarda o arranjo do leitor
      if (scope.graphView !== 'tudo') return;
      this.positions.set(id, { x, y });
      writeStored('local', POSITIONS_KEY, JSON.stringify([...this.positions]));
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

  // ------------------------------------------------------------ ações

  protected async onSelect(id: number | undefined): Promise<void> {
    if (id === this.scope.focus) return;
    this.focusOn(id);
  }

  protected async onPickParent(parentId: number | null): Promise<void> {
    const category = this.find(this.scope.focus);
    if (!category || category.parentId === parentId) return;
    if (parentId !== null && this.descendants(category.id).has(parentId)) return; // sem ciclo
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
    this.model = this.model.filter((c) => c.id !== category.id).map((c) => ({ ...c, relations: c.relations.filter((r) => r.targetId !== category.id) }));
    this.changed();
    this.focusOn(category.parentId ?? undefined);
  }

  protected async onRemoveRelation(kind: RelationKind, targetId: number): Promise<void> {
    const category = this.find(this.scope.focus);
    if (!category) return;
    this.replace({ ...category, relations: category.relations.filter((r) => !(r.kind === kind && r.targetId === targetId)) });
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
    this.replace({ ...from, relations: [...from.relations, { kind: 'compativel_com', targetId: to.id }] });
    this.scope.notice = t('products.categories.relationCreated', { from: from.name, relation: RELATION_LABELS.compativel_com, to: to.name });
    this.changed();
  }

  protected async onRename(elementId: string, label: string): Promise<void> {
    this.rename(categoryIdOf(elementId), label);
  }

  protected async onMenu(code: string, elementId: string): Promise<void> {
    const id = categoryIdOf(elementId);
    if (id === undefined || !this.find(id)) return;
    if (code === 'focar') this.focusOn(id);
    else if (code === 'filha') this.addCategory(id);
    else if (code === 'produtos') await this.showProducts(id);
    else if (code === 'excluir') {
      this.focusOn(id);
      if (this.scope.canDelete) await this.onDelete();
      else this.scope.notice = t('products.categories.cannotDelete', { name: this.find(id)!.name, hint: this.scope.deleteHint });
    }
  }

  protected async onGraphView(view: GraphView): Promise<void> {
    if (view === this.scope.graphView) return;
    this.scope.graphView = view;
    writeStored('local', VIEW_KEY, view);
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
      await new CategoryUpdate().categories(this.model).run(apiSession());
      this.concept?.forget();
      this.show(await categories());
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
    this.show(await categories());
  }

  protected async onBack(): Promise<void> {
    await new ProductListKeys(this.app).flip();
  }

  protected async onShowProducts(): Promise<void> {
    await this.showProducts(this.scope.focus);
  }

  // ------------------------------------------------------------ carga e desenho

  private load(): void {
    const token = ++this.pending;
    this.scope.loading = true;
    void this.deliver(
      categories(),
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

  /** O modelo do servidor vira a cópia de trabalho. */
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

  /** O formulário e o grafo da categoria em foco. */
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
    const graph = this.buildGraph();
    const current = this.scope.graph;
    // o mesmo desenho não é refeito (o editor perderia o que o usuário arrumou)
    if (JSON.stringify(graph) !== JSON.stringify(current)) this.scope.graph = graph;
  }

  /**
   * O grafo. No ramo, a vizinhança da categoria em foco (mãe, ela, filhas e destinos das relações),
   * em posições calculadas aqui (o desenho é sempre o mesmo para o mesmo foco); sem foco, as de
   * primeiro nível. No catálogo inteiro, as posições guardadas pelo leitor (ou o layout em árvore).
   */
  private buildGraph(): CategoryGraph {
    const focus = this.find(this.scope.focus);
    const placed = new Map<number, { x: number; y: number }>();
    let whole = false;
    if (this.scope.graphView === 'tudo') {
      whole = true;
      for (const c of this.model) placed.set(c.id, this.positions.get(conceptId(c.id)) ?? { x: 0, y: 0 });
    } else if (!focus) {
      this.model.filter((c) => c.parentId === null).forEach((c, i) => placed.set(c.id, { x: 20 + (i % 3) * 205, y: 30 + Math.floor(i / 3) * 170 }));
    } else {
      const parent = this.find(focus.parentId);
      const children = this.model.filter((c) => c.parentId === focus.id);
      const perRow = 3;
      const width = Math.min(children.length, perRow) * 205;
      const center = Math.max(20, width / 2 - 95);
      if (parent) placed.set(parent.id, { x: center, y: 20 });
      const focusY = parent ? 140 : 30;
      placed.set(focus.id, { x: center, y: focusY });
      const childrenY = focusY + 90 + focus.attributes.length * 22;
      children.forEach((c, i) => placed.set(c.id, { x: 20 + (i % perRow) * 205, y: childrenY + Math.floor(i / perRow) * 110 }));
      const right = Math.max(width, center + 240) + 80;
      focus.relations.forEach((r, i) => {
        if (!placed.has(r.targetId)) placed.set(r.targetId, { x: right, y: focusY + i * 90 });
      });
    }
    const concepts = this.model
      .filter((c) => placed.has(c.id))
      .map((c) => {
        const at = placed.get(c.id)!;
        // no ramo, só a em foco mostra os atributos (o desenho fica legível)
        const attributes = whole || c.id === focus?.id || (!focus && c.parentId === null) ? c.attributes : [];
        return { id: conceptId(c.id), name: c.name, root: c.parentId === null, x: at.x, y: at.y, attributes };
      });
    const relations = [];
    for (const c of this.model) {
      if (!placed.has(c.id)) continue;
      if (c.parentId !== null && placed.has(c.parentId))
        relations.push({ from: conceptId(c.parentId), to: conceptId(c.id), label: t('products.categories.contains') });
      for (const r of c.relations)
        if (placed.has(r.targetId)) relations.push({ from: conceptId(c.id), to: conceptId(r.targetId), label: RELATION_LABELS[r.kind] });
    }
    const positioned = !whole || this.model.every((c) => this.positions.has(conceptId(c.id)));
    return { concepts, relations, positioned };
  }

  // ------------------------------------------------------------ apoio

  private focusOn(id: number | undefined): void {
    this.scope.focus = id;
    this.showFocus();
    this.updateHistory(); // mesmo place: a categoria em foco é parâmetro
  }

  private addCategory(parentId: number | null): void {
    const id = this.model.reduce((max, c) => Math.max(max, c.id), 0) + 1;
    this.model = [...this.model, { id, parentId, name: t('products.categories.newCategory'), attributes: [], relations: [] }];
    this.counts.set(id, 0);
    this.changed();
    this.focusOn(id);
  }

  private rename(id: number | undefined, label: string): void {
    const category = this.find(id);
    const name = label.trim().slice(0, 60);
    if (!category || !name || name === category.name) return;
    this.replace({ ...category, name });
    if (id === this.scope.focus) this.scope.name = name;
    this.changed();
  }

  private find(id: number | null | undefined): Category | undefined {
    return id === null || id === undefined ? undefined : this.model.find((c) => c.id === id);
  }

  private replace(category: Category): void {
    this.model = this.model.map((c) => (c.id === category.id ? category : c));
  }

  private descendants(id: number): Set<number> {
    const ids = new Set<number>();
    for (let grew = true; grew;) {
      grew = false;
      for (const c of this.model) {
        if (c.parentId !== null && (c.parentId === id || ids.has(c.parentId)) && !ids.has(c.id)) {
          ids.add(c.id);
          grew = true;
        }
      }
    }
    return ids;
  }

  /** O modelo mudou: marca, redesenha a árvore e o foco. */
  private changed(): void {
    this.scope.dirty = true;
    this.showItems();
    this.showFocus();
  }

  private async showProducts(id: number | undefined): Promise<void> {
    const keys = new ProductListKeys(this.app); // do estado: os outros filtros vão junto
    keys.category = id;
    keys.page = 1;
    await keys.flip();
  }
}

/** As posições guardadas (o armazenamento pode faltar ou trazer lixo). */
function readPositions(): Map<string, { x: number; y: number }> {
  try {
    const list = JSON.parse(readStored('local', POSITIONS_KEY) ?? '[]') as unknown;
    if (!Array.isArray(list)) return new Map();
    return new Map(
      list.filter(
        (entry): entry is [string, { x: number; y: number }] =>
          Array.isArray(entry) && typeof entry[0] === 'string' && typeof entry[1]?.x === 'number' && typeof entry[1]?.y === 'number',
      ),
    );
  } catch {
    return new Map();
  }
}

/** As categorias, com a contagem de produtos. */
async function categories(): Promise<CategoryRow[]> {
  return (await new CategoryQuery().run(apiSession())).categories;
}
