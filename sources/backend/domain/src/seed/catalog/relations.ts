/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 */

/** Relações da ontologia entre categorias (pelos nomes). */
export const RELATIONS: readonly (readonly [string, 'e_um' | 'compativel_com', string])[] = [
  ['Alimento úmido para cães', 'compativel_com', 'Comedouros e bebedouros'],
  ['Ração para cães filhotes', 'compativel_com', 'Vermífugos'],
  ['Areia sanitária', 'compativel_com', 'Ração para gatos adultos'],
  ['Antipulgas e carrapatos', 'compativel_com', 'Banho'],
  ['Coleiras', 'compativel_com', 'Guias'],
  ['Peitorais', 'compativel_com', 'Guias'],
  ['Filtros e bombas', 'compativel_com', 'Aquários'],
  ['Alimento para peixes', 'compativel_com', 'Aquários'],
  ['Alimento para aves', 'compativel_com', 'Gaiolas e viveiros'],
  ['Alimento para répteis', 'compativel_com', 'Terrários'],
  ['Petiscos para gatos', 'e_um', 'Petiscos'],
  ['Arranhadores', 'compativel_com', 'Varinhas e ratinhos'],
];
