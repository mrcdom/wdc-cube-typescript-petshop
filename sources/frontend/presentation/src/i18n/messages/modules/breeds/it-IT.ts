/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Textos de `breeds`: it-IT. As chaves ficam sob `breeds.` (ex.: `t('breeds.title')`).
 */
import type { Shape } from '../../shape';
import type { pt } from './pt-BR';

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
