/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Scope of `/store/breeds` (Breeds): the tree species → group → breed and the focused breed.
 */
import { Observable, observe, Scope } from 'wdc-cube';
import { t } from '../../../../i18n/i18n';

/** Taxonomy node (the same tree draws the list and the hyperbolic chart). */
export interface TaxonNode {
  /** Node id in the chart (`s:dog`, `g:dog:Companhia`, `b:12`). */
  id: string;
  /** Numeric code of the node (for widgets that identify by number): the breed id, or 10000+ / 20000+. */
  code: number;
  name: string;
  /** Pets registered below the node. */
  pets: number;
  /** `species`, `group` or `breed`. */
  kind: 'species' | 'group' | 'breed';
  children: TaxonNode[];
}

/** Summary row of the focused breed (key and value). */
export type FactRow = readonly [label: string, value: string];

/** Breeds screen (`/store/breeds`). */
@Observable
export class BreedsScope extends Scope {
  @observe() title = t('breeds.title');
  /** The root of the taxonomy (absent until loaded). */
  @observe() tree?: TaxonNode;
  /** Focused breed (from the address). */
  @observe() breedId?: number;
  /** Node to center in the chart (the focused breed, or the one chosen in the tree). */
  @observe() centerId = 'raiz';
  /** Name of the focused breed. */
  @observe() focusName = '';
  /** Summary of the focused breed. */
  @observe() facts: FactRow[] = [];
  @observe() loading = true;
  @observe() error = '';
  /** Total for the subtitle. */
  @observe() summary = '';

  /** Focuses the breed (by id). */
  onFocusBreed = Scope.ASYNC_ACTION_NUMBER;
  /** Takes the chart to any node (species, group or breed), by the chart id. */
  onFocusNode = Scope.ASYNC_ACTION_STRING;
  onRetry = Scope.ASYNC_ACTION;
}
