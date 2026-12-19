/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Category model: the tree on the left, the graph editor (Cytoscape.js) in the middle (branch of the category in focus or the whole
 * catalog; dragging from one concept to another relates them, double click renames, right button opens the menu,
 * "Arrange as tree") and the panel of the category in focus on the right. Discard / Save model.
 */
import { createSignal, For, Show, type Element } from 'solid-js';
import { I18n, t } from 'petshop-frontend-presentation/i18n';
import type { ViewFactory, ViewProps } from 'wdc-cube-solid';
import { GRAPH_VIEWS, ProductCategoriesScope } from 'petshop-frontend-presentation/products';
import { Button, Card, GraphEditor, PageHeader, Segmented, Select, TextField } from '../../../components/ui';
/* the whole products CSS, in the same order as the list (there is a single cascade) */
import './v-products/v-product-list.css';
import './v-products/category-tree.css';
import './v-products/v-product-list-filters.css';
import './v-products/v-product-detail.css';
import './v-products/v-product-import.css';
import './v-product-categories.css';

// functions, not constants: the language is picked after the import
const menu = () => [
  { code: 'focus', label: t('products.categories.menu.focus') },
  { code: 'add_child', label: t('products.categories.menu.add_child') },
  { code: 'products', label: t('products.categories.menu.products') },
  { code: 'delete', label: t('products.categories.menu.delete'), danger: true },
];

/** The category model screen. */
export function ProductCategoriesView(props: ViewProps<ProductCategoriesScope>): Element {
  const s = props.scope;
  const conceptOf = (id: number | undefined) => (id === undefined ? undefined : `c${id}`);
  /** "Arrange as tree" requests (the editor lays out with dagre and returns the positions). */
  const [arrangeRequest, setArrangeRequest] = createSignal(0);
  const nodes = () =>
    s.graph.concepts.map((c) => ({
      id: c.id,
      name: c.name,
      x: c.x,
      y: c.y,
      root: c.root,
      detail: c.attributes.length ? t('products.categories.attributesOf', { list: c.attributes.join(', ') }) : '',
    }));
  const depthOf = (id: number) => {
    let depth = 0;
    let current = s.items.find((item) => item.id === id);
    while (current && current.parentId !== null && depth < 10) {
      const parentId = current.parentId;
      current = s.items.find((item) => item.id === parentId);
      depth++;
    }
    return depth;
  };
  return (
    <div class="categories">
      <PageHeader
        title={t('products.categories.title')}
        subtitle={s.dirty ? t('products.categories.dirty') : t('products.categories.clean')}
        actions={
          <>
            <Button icon="chevron-left" onClick={() => void s.onBack()}>
              {t('products.categories.back')}
            </Button>
            <Button disabled={!s.dirty || s.saving} onClick={() => void s.onDiscard()}>
              {t('products.categories.discard')}
            </Button>
            <Button variant="primary" disabled={!s.dirty || s.saving} onClick={() => void s.onSave()}>
              {s.saving ? t('products.categories.saving') : t('products.categories.save')}
            </Button>
          </>
        }
      />
      <Show when={s.error}>
        <p class="form-error" role="alert">
          {s.error}
        </p>
      </Show>
      <Show when={s.notice}>
        <p class="notice" role="status">
          {s.notice}
        </p>
      </Show>
      <div class={['categories-layout', s.loading && 'is-loading']} aria-busy={s.loading ? 'true' : 'false'}>
        <Card class="categories-tree" title={t('products.categories.tree')}>
          <ul class="cat-list" role="tree" aria-label={t('products.categories.title')}>
            <For each={s.items} keyed={(item: (typeof s.items)[number]) => item.id}>
              {(item) => (
                <li role="treeitem" aria-selected={item().id === s.focus ? 'true' : 'false'}>
                  <button
                    type="button"
                    class={['tree-row', 'tree-all', item().id === s.focus && 'tree-row-on']}
                    style={{ 'padding-left': `${8 + depthOf(item().id) * 14}px` }}
                    onClick={() => void s.onSelect(item().id)}
                  >
                    <span>{item().name}</span>
                    <span class="tree-count">{I18n.INSTANCE.number(item().count)}</span>
                  </button>
                </li>
              )}
            </For>
          </ul>
          <Button size="sm" variant="ghost" onClick={() => void s.onAddRoot()}>
            {t('products.categories.addRoot')}
          </Button>
        </Card>

        <div class="categories-graph">
          <div class="row">
            <Segmented
              ariaLabel={t('products.categories.graphViews')}
              options={GRAPH_VIEWS.map((v) => ({ value: v, label: t(`products.categories.views.${v}`) }))}
              value={s.graphView}
              onChange={(v) => void s.onGraphView(v as typeof s.graphView)}
            />
            <Show when={s.graphView === 'all'}>
              <Button size="sm" onClick={() => setArrangeRequest(arrangeRequest() + 1)}>
                {t('products.categories.arrange')}
              </Button>
            </Show>
            <div class="spacer" />
            <span class="muted categories-hint">{t('products.categories.graphHint')}</span>
          </div>
          <GraphEditor
            ariaLabel={t('products.categories.graph')}
            nodes={nodes()}
            edges={s.graph.relations}
            version={s.graph}
            autoLayout={!s.graph.positioned}
            arrangeRequest={arrangeRequest()}
            treeLabel={t('products.categories.contains')}
            selected={conceptOf(s.focus)}
            menu={menu()}
            onSelect={(id) => void s.onMenu('focus', id)}
            onMove={(id, x, y) => s.onMoveConcept(id, x, y)}
            onConnect={(from, to) => void s.onConnect(from, to)}
            onRename={(id, name) => void s.onRename(id, name)}
            onMenu={(code, id) => void s.onMenu(code, id)}
          />
        </div>

        <Card class="categories-focus" title={t('products.categories.focus')}>
          <p class="muted">{s.focusLabel}</p>
          <Show when={s.hasFocus}>
            <div class="stack">
              <TextField label={t('products.categories.name')} value={s.name} onInput={s.onSyncName} />
              <Select
                label={t('products.categories.parent')}
                options={s.parentOptions.map((option, index) => ({ value: String(index), label: option.label }))}
                value={String(s.parentIndex)}
                onChange={(value) => void s.onPickParent(s.parentOptions[Number(value)]?.id ?? null)}
              />
              <TextField
                label={t('products.categories.attributes')}
                multiline
                value={s.attributesText}
                onInput={s.onSyncAttributes}
                description={t('products.categories.attributesHint')}
              />
              <div>
                <div class="field-label">{t('products.categories.relationsTitle')}</div>
                <Show when={s.relations.length} fallback={<p class="muted">{t('products.categories.noRelations')}</p>}>
                  <ul class="relations">
                    <For each={s.relations}>
                      {(relation) => (
                        <li>
                          <span>{relation.label}</span>
                          <button
                            type="button"
                            class="chip-x"
                            aria-label={t('products.categories.removeRelation', { label: relation.label })}
                            onClick={() => void s.onRemoveRelation(relation.kind, relation.targetId)}
                          >
                            ×
                          </button>
                        </li>
                      )}
                    </For>
                  </ul>
                </Show>
              </div>
              <div class="row categories-actions">
                <Button size="sm" onClick={() => void s.onAddChild()}>
                  {t('products.categories.addChild')}
                </Button>
                <Button size="sm" onClick={() => void s.onShowProducts()}>
                  {t('products.categories.showProducts')}
                </Button>
                <Button size="sm" variant="danger" disabled={!s.canDelete} title={s.deleteHint} onClick={() => void s.onDelete()}>
                  {t('products.categories.delete')}
                </Button>
              </div>
              <Show when={s.deleteHint}>
                <span class="muted">{s.deleteHint}</span>
              </Show>
            </div>
          </Show>
        </Card>
      </div>
    </div>
  );
}

/** Registers the category model view. */
export function registerViews(rv: typeof ViewFactory.register): void {
  rv(ProductCategoriesScope, ProductCategoriesView);
}
