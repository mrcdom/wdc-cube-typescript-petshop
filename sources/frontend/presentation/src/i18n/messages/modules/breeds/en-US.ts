/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Textos de `breeds`: en-US. As chaves ficam sob `breeds.` (ex.: `t('breeds.title')`).
 */
import type { Shape } from '../../shape';
import type { pt } from './pt-BR';

export const en = {
  title: 'Breeds',
  root: 'Species',
  summary: '{species} species, {breeds} breeds and {pets} registered pets',
  species: 'Species',
  group: 'Group',
  pets: 'Registered pets',
  inSpecies: 'In the species',
  inSpeciesValue: '{share}% of pets',
  inGroup: 'In the group',
  inGroupValue: '{pets} pets',
  retry: 'Try again',
  loading: 'Loading breeds…',
  tree: 'Species and breeds',
  path: 'Path',
  chartLabel: 'Radial tree centered on {name}',
  tooltip: '{name}: {pets} pets',
  hint: 'Click a node to bring it to the center; the path above goes back.',
  focus: 'Breed in focus',
  pick: 'Choose a breed in the tree or in the chart.',
} satisfies Shape<typeof pt>;
