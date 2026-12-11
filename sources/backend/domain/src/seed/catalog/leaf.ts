/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { Text } from '../text';

/** A definição dos produtos de uma categoria folha. */
export interface Leaf {
  nouns: Text[];
  variants: Text[];
  sizes: Text[];
  /** Preço em centavos (mín., máx.). */
  price: [number, number];
  tags: string[];
  perishable?: boolean;
  /** Peso na distribuição dos 5.000 produtos. */
  weight?: number;
}

/** Um nó da árvore de categorias. */
export interface Node {
  name: Text;
  attributes?: Text[];
  children?: Node[];
  leaf?: Leaf;
}
