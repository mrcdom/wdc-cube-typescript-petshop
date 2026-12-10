/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Tipos da grade com os dados no cliente.
 */
import { type Element } from 'solid-js';

export type ClientColumn<T> = {
  id: string;
  header: string;
  /** O valor cru da célula: filtra, ordena, agrupa e soma. */
  value: (row: T) => string | number;
  /** O desenho da célula (padrão: o valor formatado). */
  cell?: (row: T) => Element;
  /** Formata um número (célula, grupo e total). */
  format?: (value: number) => string;
  align?: 'left' | 'right' | 'center';
  width?: string;
  /** Sem filtro nem ordem (coluna de ações). */
  plain?: boolean;
  /** Soma nos grupos e no rodapé. */
  sum?: boolean;
};

export type ClientGridProps<T> = {
  columns: readonly ClientColumn<T>[];
  rows: readonly T[];
  rowKey: (row: T) => string | number;
  /** Id da coluna que agrupa (vazio: lista plana). */
  groupBy?: string | undefined;
  loading?: boolean;
  error?: string | undefined;
  onRetry?: () => void;
  empty?: string;
  rowClass?: (row: T) => string | undefined;
  class?: string;
  ariaLabel?: string;
  /** Altura de cada linha, em px (a rolagem virtual precisa dela fixa). */
  rowHeight?: number;
};

export type Item<T> =
  { kind: 'group'; key: string; id: string; label: string; count: number; sums: Record<string, number>; open: boolean } | { kind: 'row'; key: string; row: T };
