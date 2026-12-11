/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Scope de `/store/products/categories`: o modelo do catálogo (categorias, atributos e relações) em
 * edição, o grafo que o editor de ontologia desenha e o formulário da categoria em foco.
 */
import { t } from '../../../../../i18n/i18n';
import { Observable, observe, Scope } from 'wdc-cube';
import { formatQuantity } from '../catalog-format';

/** Tipos de relação entre categorias (além de "contém", que é a árvore). */
export const RELATION_LABELS = {
  get is_a(): string {
    return t('products.categories.relations.is_a');
  },
  get compatible_with(): string {
    return t('products.categories.relations.compatible_with');
  },
};

/** Tipo de relação. */
export type RelationKind = keyof typeof RELATION_LABELS;

/** Uma categoria na árvore. */
export interface CategoryItem {
  id: number;
  parentId: number | null;
  name: string;
  /** Produtos da categoria e das descendentes. */
  count: number;
  /** Rótulo da árvore ("Banho (214)"). */
  label: string;
}

/** Um conceito do grafo, com a posição guardada (ou sem, para o layout decidir). */
export interface GraphConcept {
  id: string;
  name: string;
  /** Categoria de primeiro nível (desenhada como palavra-chave). */
  root: boolean;
  x: number;
  y: number;
  /** Atributos da categoria (propriedades do conceito). */
  attributes: string[];
}

/** Uma ligação do grafo. */
export interface GraphRelation {
  from: string;
  to: string;
  label: string;
}

/** O grafo que o editor desenha (trocado inteiro quando o modelo muda). */
export interface CategoryGraph {
  concepts: GraphConcept[];
  relations: GraphRelation[];
  /** Há posições guardadas para todos (senão, o editor organiza em árvore). */
  positioned: boolean;
}

/** Uma relação da categoria em foco, para a lista. */
export interface RelationItem {
  kind: RelationKind;
  targetId: number;
  label: string;
}

/** O que o grafo mostra. */
export const GRAPH_VIEWS = ['branch', 'all'] as const;

/** O que o grafo mostra. */
export type GraphView = (typeof GRAPH_VIEWS)[number];

/** Tela do modelo de categorias. */
@Observable
export class ProductCategoriesScope extends Scope {
  @observe() loading = false;
  @observe() saving = false;
  @observe() error?: string;
  /** Aviso da última gravação (fica, mesmo se um flip falhar: regra 18). */
  @observe({ kept: true }) notice?: string;
  /** Há alterações não gravadas. */
  @observe() dirty = false;

  /** A árvore de categorias (do modelo em edição). */
  @observe() items: CategoryItem[] = [];
  /** Categoria em foco (do endereço). */
  @observe() focus?: number;
  /** O grafo do editor. */
  @observe() graph: CategoryGraph = { concepts: [], relations: [], positioned: true };
  /** Grafo do ramo da categoria em foco ou do catálogo inteiro (preferência do leitor). */
  @observe() graphView: GraphView = 'branch';

  // formulário da categoria em foco (espelhos)
  @observe() name = '';
  @observe() attributesText = '';
  @observe() parentId: number | null = null;
  @observe() relations: RelationItem[] = [];
  /** Produtos da categoria em foco. */
  @observe() focusCount = 0;
  @observe() focusHasChildren = false;

  onSelect = Scope.ASYNC_ACTION_ONE<number | undefined>();
  onSyncName = Scope.SYNC_ACTION_STRING;
  onSyncAttributes = Scope.SYNC_ACTION_STRING;
  /** Muda a categoria-mãe da em foco (`null` = primeiro nível). */
  onPickParent = Scope.ASYNC_ACTION_ONE<number | null>();
  onAddChild = Scope.ASYNC_ACTION;
  onAddRoot = Scope.ASYNC_ACTION;
  onDelete = Scope.ASYNC_ACTION;
  onRemoveRelation = Scope.ASYNC_ACTION_TWO<RelationKind, number>();
  /** O usuário ligou dois conceitos no grafo: vira "compatível com". */
  onConnect = Scope.ASYNC_ACTION_TWO<string, string>();
  /** O usuário renomeou um conceito no grafo. */
  onRename = Scope.ASYNC_ACTION_TWO<string, string>();
  /** Um conceito mudou de lugar (guardado como preferência do leitor). */
  onMoveConcept = Scope.SYNC_ACTION_THREE<string, number, number>();
  /** Opção do menu de contexto de um conceito (`focus`, `add_child`, `delete`, `products`). */
  onMenu = Scope.ASYNC_ACTION_TWO<string, string>();
  onGraphView = Scope.ASYNC_ACTION_ONE<GraphView>();
  onSave = Scope.ASYNC_ACTION;
  onDiscard = Scope.ASYNC_ACTION;
  onBack = Scope.ASYNC_ACTION;
  /** Vai à lista filtrada pela categoria em foco. */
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

  /** Só sai do modelo quem não tem produtos nem subcategorias. */
  get canDelete(): boolean {
    return this.hasFocus && this.focusCount === 0 && !this.focusHasChildren;
  }

  get deleteHint(): string {
    if (!this.hasFocus) return '';
    if (this.focusCount > 0) return t('products.categories.hintProducts');
    if (this.focusHasChildren) return t('products.categories.hintChildren');
    return '';
  }

  /** As mães possíveis da categoria em foco (nem ela nem as descendentes), com "primeiro nível". */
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

  /** Caminho da raiz até a categoria ("Alimentação › Petiscos"). */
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
