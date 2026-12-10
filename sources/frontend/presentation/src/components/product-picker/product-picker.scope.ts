/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Scope do seletor de produto (combo com itens sob demanda; estoque, PDV e pedido de compra).
 */
import { Observable, observe, Scope } from 'wdc-cube';
import { t } from '../../i18n/i18n';

/** Opção do seletor. */
export interface ProductOption {
  /** Id. */
  id: number;
  /** Texto da opção ("PC-00012 · Ração Adultos 3 kg · R$ 89,90"). */
  label: string;
}

/** Seletor de produto. */
@Observable
export class ProductPickerScope extends Scope {
  /** Rótulo do campo. */
  @observe() caption = t('components.productPicker.caption');
  /** Texto digitado (espelho da digitação). */
  @observe() text = '';
  /** Opções da última busca. */
  @observe() options: ProductOption[] = [];
  /** Total de produtos que atendem à última busca. */
  @observe() total = 0;
  /** O escolhido. */
  @observe() selectedId?: number;
  /** Texto do escolhido (o campo o mostra). */
  @observe() selectedLabel = '';
  @observe() loading = false;
  @observe() enabled = true;

  /** Espelho da digitação (sem guarda). */
  onSyncText = Scope.SYNC_ACTION_STRING;
  /** Busca os produtos do texto (preenche `options`). */
  onSearch = Scope.ASYNC_ACTION_STRING;
  onPick = Scope.ASYNC_ACTION_NUMBER;
}
