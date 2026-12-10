/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Scope de `/loja/estoque/movimento`: o produto (escolhido aqui ou vindo do endereço), o tipo e a
 * quantidade, o saldo que vai ficar e os últimos movimentos do produto na unidade.
 */
import { t } from '../../../../../i18n/i18n';
import { Observable, observe, Scope } from 'wdc-cube';
import { ProductPickerScope } from '../../../../../components/product-picker/product-picker.scope';
import { formatQuantity } from '../../products/catalog-format';
import { MOVEMENT_KINDS, type MovementKind } from './stock-movement.key';

/** Nome de cada tipo de movimento. */
export const MOVEMENT_LABELS: Record<MovementKind, string> = {
  get entrada() {
    return t('stock.movement.kinds.entrada');
  },
  get saida() {
    return t('stock.movement.kinds.saida');
  },
  get ajuste() {
    return t('stock.movement.kinds.ajuste');
  },
};

/** Um movimento recente, pronto para leitura. */
export interface MovementRow {
  id: number;
  at: string;
  kindLabel: string;
  /** "+12", "-3". */
  quantity: string;
  /** Saída do estoque. */
  negative: boolean;
}

/** Diálogo de movimento de estoque. */
@Observable
export class StockMovementScope extends Scope {
  @observe() title = t('stock.movement.title');
  /** Produto (do endereço). */
  @observe() product?: number;
  @observe() productName = '';
  @observe() sku = '';
  @observe() imageUrl = '';
  @observe() unitName = '';
  /** Quantidade em estoque na unidade, antes do movimento. */
  @observe() current = 0;
  @observe() minimum = 0;
  @observe() kind: MovementKind = 'entrada';
  @observe() quantityText = '';
  @observe() loading = false;
  @observe() saving = false;
  @observe() submitted = false;
  /** Falha da gravação (fica, mesmo se um flip falhar: regra 18). */
  @observe({ kept: true }) failure?: string;
  @observe() recent: MovementRow[] = [];
  /** O seletor de produto (quando o produto não veio escolhido). */
  @observe() picker?: ProductPickerScope;

  readonly kinds = MOVEMENT_KINDS;
  readonly kindLabels = MOVEMENT_KINDS.map((kind) => MOVEMENT_LABELS[kind]);

  /** Escolhe o tipo (índice em {@link kinds}); o tipo vai ao endereço. */
  onPickKind = Scope.ASYNC_ACTION_NUMBER;
  onSyncQuantity = Scope.SYNC_ACTION_STRING;
  /** Troca o produto (volta ao seletor). */
  onChangeProduct = Scope.ASYNC_ACTION;
  onSave = Scope.ASYNC_ACTION;
  /** Fecha o diálogo (volta ao estoque). */
  onClose = Scope.ASYNC_ACTION;

  get kindIndex(): number {
    return MOVEMENT_KINDS.indexOf(this.kind);
  }

  /** A quantidade digitada, com o sinal do tipo (o ajuste aceita negativo). */
  get delta(): number | undefined {
    const text = this.quantityText.trim();
    if (!/^-?\d{1,6}$/.test(text)) return undefined;
    const value = Number(text);
    if (value === 0) return undefined;
    if (this.kind === 'ajuste') return value;
    if (value < 0) return undefined;
    return this.kind === 'saida' ? -value : value;
  }

  get quantityError(): string | null {
    if (!this.submitted && !this.quantityText) return null;
    if (this.delta === undefined) return this.kind === 'ajuste' ? t('stock.movement.diffError') : t('stock.movement.quantityError');
    if (this.current + this.delta < 0) return t('stock.movement.noStock', { qty: formatQuantity(this.current) });
    return null;
  }

  /** O que fica no estoque depois do movimento. */
  get resultLabel(): string {
    const delta = this.delta;
    if (delta === undefined) return t('stock.movement.inStock', { qty: formatQuantity(this.current) });
    return `${formatQuantity(this.current)} → ${formatQuantity(this.current + delta)}`;
  }

  get quantityCaption(): string {
    return this.kind === 'ajuste' ? t('stock.movement.diffCaption') : t('stock.movement.quantityCaption');
  }

  get canSave(): boolean {
    return this.product !== undefined && !this.saving && !this.loading;
  }
}
