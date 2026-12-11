/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { Text } from '../../repo/translated_text';

/** The definition of a leaf category's products. */
export interface Leaf {
  nouns: Text[];
  variants: Text[];
  sizes: Text[];
  /** Price in cents (min., max.). */
  price: [number, number];
  tags: string[];
  perishable?: boolean;
  /** Weight in the distribution of the 5,000 products. */
  weight?: number;
}

/** A node of the category tree. */
export interface Node {
  name: Text;
  attributes?: Text[];
  children?: Node[];
  leaf?: Leaf;
}
