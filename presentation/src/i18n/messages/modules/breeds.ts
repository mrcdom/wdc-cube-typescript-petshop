/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Textos de `breeds`: pt-BR (base), en-US e it-IT. As chaves ficam sob `breeds.` (ex.: `t('breeds.title')`).
 */
import type { Shape } from '../shape';

export const pt = {
  title: 'Raças',
  root: 'Espécies',
  summary: '{species} espécies, {breeds} raças e {pets} pets cadastrados',
  species: 'Espécie',
  group: 'Grupo',
  pets: 'Pets cadastrados',
  inSpecies: 'Na espécie',
  inSpeciesValue: '{share}% dos pets',
  inGroup: 'No grupo',
  inGroupValue: '{pets} pets',
  retry: 'Tentar de novo',
  loading: 'Carregando as raças…',
  tree: 'Espécies e raças',
  path: 'Caminho',
  chartLabel: 'Árvore radial centrada em {name}',
  tooltip: '{name}: {pets} pets',
  hint: 'Clique num nó para trazê-lo ao centro; o caminho acima volta.',
  focus: 'Raça em foco',
  pick: 'Escolha uma raça na árvore ou no gráfico.',
};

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

export const it = {
  title: 'Razze',
  root: 'Specie',
  summary: '{species} specie, {breeds} razze e {pets} animali registrati',
  species: 'Specie',
  group: 'Gruppo',
  pets: 'Animali registrati',
  inSpecies: 'Nella specie',
  inSpeciesValue: '{share}% degli animali',
  inGroup: 'Nel gruppo',
  inGroupValue: '{pets} animali',
  retry: 'Riprova',
  loading: 'Caricamento delle razze…',
  tree: 'Specie e razze',
  path: 'Percorso',
  chartLabel: 'Albero radiale centrato su {name}',
  tooltip: '{name}: {pets} animali',
  hint: 'Clicca su un nodo per portarlo al centro; il percorso sopra torna indietro.',
  focus: 'Razza in evidenza',
  pick: 'Scegli una razza nell’albero o nel grafico.',
} satisfies Shape<typeof pt>;
