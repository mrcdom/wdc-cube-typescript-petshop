/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Modelo de categorias: a árvore à esquerda, o editor de grafo (Cytoscape.js) no meio (ramo da categoria em foco ou catálogo
 * inteiro; arrastar de um conceito a outro relaciona, duplo clique renomeia, botão direito abre o menu,
 * "Organizar em árvore") e o painel da categoria em foco à direita. Descartar / Gravar modelo.
 */
import { createSignal, For, Show, type Element } from 'solid-js';
import type { ViewFactory, ViewProps } from 'wdc-cube-solid';
import { GRAPH_VIEWS, ProductCategoriesScope } from 'petshop-presentation/products';
import { Button, Card, GraphEditor, PageHeader, Segmented, Select, TextField } from '../../../components/ui';
import './products.css';

const VIEW_LABELS: Record<string, string> = { ramo: 'Ramo em foco', tudo: 'Catálogo inteiro' };
const TREE_LABEL = 'contém';
const MENU = [
  { code: 'focar', label: 'Pôr em foco' },
  { code: 'filha', label: 'Nova subcategoria' },
  { code: 'produtos', label: 'Ver os produtos' },
  { code: 'excluir', label: 'Excluir', danger: true },
];

/** A tela do modelo de categorias. */
export function ProductCategoriesView(props: ViewProps<ProductCategoriesScope>): Element {
  const s = props.scope;
  const conceptOf = (id: number | undefined) => (id === undefined ? undefined : `c${id}`);
  /** Pedidos de "Organizar em árvore" (o editor organiza com o dagre e devolve as posições). */
  const [arrangeRequest, setArrangeRequest] = createSignal(0);
  const nodes = () =>
    s.graph.concepts.map((c) => ({ id: c.id, name: c.name, x: c.x, y: c.y, root: c.root, detail: c.attributes.length ? `Atributos: ${c.attributes.join(', ')}` : '' }));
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
        title="Categorias"
        subtitle={s.dirty ? 'Modelo com alterações não gravadas' : 'Modelo do catálogo'}
        actions={
          <>
            <Button icon="chevron-left" onClick={() => void s.onBack()}>
              Voltar
            </Button>
            <Button disabled={!s.dirty || s.saving} onClick={() => void s.onDiscard()}>
              Descartar
            </Button>
            <Button variant="primary" disabled={!s.dirty || s.saving} onClick={() => void s.onSave()}>
              {s.saving ? 'Gravando…' : 'Gravar modelo'}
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
      <div class={['categories-layout', s.loading && 'is-loading']}>
        <Card class="categories-tree" title="Árvore">
          <ul class="cat-list" role="tree" aria-label="Categorias">
            <For each={s.items} keyed={(item: (typeof s.items)[number]) => item.id}>
              {(item) => (
                <li role="treeitem" aria-selected={item().id === s.focus ? 'true' : 'false'}>
                  <button type="button" class={['tree-row', 'tree-all', item().id === s.focus && 'tree-row-on']} style={{ 'padding-left': `${8 + depthOf(item().id) * 14}px` }} onClick={() => void s.onSelect(item().id)}>
                    <span>{item().name}</span>
                    <span class="tree-count">{item().count.toLocaleString('pt-BR')}</span>
                  </button>
                </li>
              )}
            </For>
          </ul>
          <Button size="sm" variant="ghost" onClick={() => void s.onAddRoot()}>
            + Categoria de primeiro nível
          </Button>
        </Card>

        <div class="categories-graph">
          <div class="row">
            <Segmented ariaLabel="O que o grafo mostra" options={GRAPH_VIEWS.map((v) => ({ value: v, label: VIEW_LABELS[v]! }))} value={s.graphView} onChange={(v) => void s.onGraphView(v as typeof s.graphView)} />
            <Show when={s.graphView === 'tudo'}>
              <Button size="sm" onClick={() => setArrangeRequest(arrangeRequest() + 1)}>
                Organizar em árvore
              </Button>
            </Show>
            <div class="spacer" />
            <span class="muted categories-hint">Com "Ligar" ativo, arraste de uma categoria até outra para relacioná-las; sem ele, arrastar move. Duplo clique renomeia; botão direito abre o menu.</span>
          </div>
          <GraphEditor
            ariaLabel="Grafo das categorias"
            nodes={nodes()}
            edges={s.graph.relations}
            version={s.graph}
            autoLayout={!s.graph.positioned}
            arrangeRequest={arrangeRequest()}
            treeLabel={TREE_LABEL}
            selected={conceptOf(s.focus)}
            menu={MENU}
            onSelect={(id) => void s.onMenu('focar', id)}
            onMove={(id, x, y) => s.onMoveConcept(id, x, y)}
            onConnect={(from, to) => void s.onConnect(from, to)}
            onRename={(id, name) => void s.onRename(id, name)}
            onMenu={(code, id) => void s.onMenu(code, id)}
          />
        </div>

        <Card class="categories-focus" title="Categoria em foco">
          <p class="muted">{s.focusLabel}</p>
          <Show when={s.hasFocus}>
            <div class="stack">
              <TextField label="Nome" value={s.name} onInput={s.onSyncName} />
              <Select
                label="Dentro de"
                options={s.parentOptions.map((option, index) => ({ value: String(index), label: option.label }))}
                value={String(s.parentIndex)}
                onChange={(value) => void s.onPickParent(s.parentOptions[Number(value)]?.id ?? null)}
              />
              <TextField label="Atributos" multiline value={s.attributesText} onInput={s.onSyncAttributes} description="Um por linha (ex.: peso, sabor)." />
              <div>
                <div class="field-label">Relações</div>
                <Show when={s.relations.length} fallback={<p class="muted">Nenhuma. No grafo, ative "Ligar" e arraste de uma categoria até outra.</p>}>
                  <ul class="relations">
                    <For each={s.relations}>
                      {(relation) => (
                        <li>
                          <span>{relation.label}</span>
                          <button type="button" class="chip-x" aria-label={`Tirar a relação ${relation.label}`} onClick={() => void s.onRemoveRelation(relation.kind, relation.targetId)}>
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
                  Nova subcategoria
                </Button>
                <Button size="sm" onClick={() => void s.onShowProducts()}>
                  Ver produtos
                </Button>
                <Button size="sm" variant="danger" disabled={!s.canDelete} title={s.deleteHint} onClick={() => void s.onDelete()}>
                  Excluir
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

/** Registra a view do modelo de categorias. */
export function registerViews(rv: typeof ViewFactory.register): void {
  rv(ProductCategoriesScope, ProductCategoriesView);
}
