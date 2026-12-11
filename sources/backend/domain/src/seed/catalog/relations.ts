/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */

/** Ontology relations between categories (by their names). */
export const RELATIONS: readonly (readonly [string, 'is_a' | 'compatible_with', string])[] = [
  ['Alimento úmido para cães', 'compatible_with', 'Comedouros e bebedouros'],
  ['Ração para cães filhotes', 'compatible_with', 'Vermífugos'],
  ['Areia sanitária', 'compatible_with', 'Ração para gatos adultos'],
  ['Antipulgas e carrapatos', 'compatible_with', 'Banho'],
  ['Coleiras', 'compatible_with', 'Guias'],
  ['Peitorais', 'compatible_with', 'Guias'],
  ['Filtros e bombas', 'compatible_with', 'Aquários'],
  ['Alimento para peixes', 'compatible_with', 'Aquários'],
  ['Alimento para aves', 'compatible_with', 'Gaiolas e viveiros'],
  ['Alimento para répteis', 'compatible_with', 'Terrários'],
  ['Petiscos para gatos', 'is_a', 'Petiscos'],
  ['Arranhadores', 'compatible_with', 'Varinhas e ratinhos'],
];
