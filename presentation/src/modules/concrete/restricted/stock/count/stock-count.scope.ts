/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Scope de `/loja/estoque/inventario`: a contagem de uma categoria (com as descendentes), editada na
 * grade célula a célula, a divergência de cada produto e o resumo antes de aplicar os ajustes.
 */
import { Observable, observe, Scope } from 'wdc-cube';
import { formatQuantity } from '../../products/catalog-format';

/** Uma linha da contagem. */
export interface CountRow {
  productId: number;
  sku: string;
  productName: string;
  categoryName: string;
  /** Quantidade no sistema. */
  expected: number;
  /** Quantidade contada (`null` = ainda não contado). */
  counted: number | null;
  /** Contado − sistema (`null` sem contagem). */
  diff: number | null;
  /** A diferença para leitura ("+3", "-2", vazio sem contagem). */
  diffText: string;
}

/** Uma categoria para a escolha. */
export interface CountCategory {
  id: number;
  label: string;
  count: number;
}

/** Diálogo de inventário. */
@Observable
export class StockCountScope extends Scope {
  @observe() title = 'Inventário';
  /** Categoria contada (do endereço). */
  @observe() category?: number;
  @observe() categories: CountCategory[] = [];
  @observe() rows: CountRow[] = [];
  @observe() unitName = '';
  @observe() loading = false;
  @observe() saving = false;
  /** Falha ou resultado da aplicação (fica, mesmo se um flip falhar: regra 18). */
  @observe({ kept: true }) notice?: string;

  onPickCategory = Scope.ASYNC_ACTION_NUMBER;
  /** Contagem de um produto (`null` apaga). */
  onCount = Scope.ASYNC_ACTION_TWO<number, number | null>();
  /** Marca como contados, com a quantidade do sistema, os que faltam. */
  onFillExpected = Scope.ASYNC_ACTION;
  onClear = Scope.ASYNC_ACTION;
  onApply = Scope.ASYNC_ACTION;
  /** Fecha o diálogo (volta ao estoque). */
  onClose = Scope.ASYNC_ACTION;

  get categoryIndex(): number {
    return this.categories.findIndex((c) => c.id === this.category);
  }

  get countedCount(): number {
    return this.rows.filter((row) => row.counted !== null).length;
  }

  get divergent(): CountRow[] {
    return this.rows.filter((row) => row.diff !== null && row.diff !== 0);
  }

  /** "12 de 40 contados · 3 divergências (−5 unidades)". */
  get summary(): string {
    if (!this.rows.length) return this.category === undefined ? 'Escolha a categoria a contar.' : 'Nenhum produto nesta categoria.';
    const divergent = this.divergent;
    const net = divergent.reduce((sum, row) => sum + row.diff!, 0);
    const sign = net > 0 ? '+' : '';
    const parts = [`${formatQuantity(this.countedCount)} de ${formatQuantity(this.rows.length)} contados`];
    parts.push(divergent.length === 1 ? '1 divergência' : `${divergent.length} divergências`);
    if (divergent.length) parts.push(`saldo ${sign}${formatQuantity(net)} un.`);
    return parts.join(' · ');
  }

  get canApply(): boolean {
    return !this.saving && this.divergent.length > 0;
  }
}
