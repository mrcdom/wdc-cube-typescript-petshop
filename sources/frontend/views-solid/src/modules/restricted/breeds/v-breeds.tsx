/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Breeds: the species → group → breed tree (with counts), the radial tree centered on the picked node (clicking a
 * node brings it to the center; the path above goes back) and the panel of the breed in focus.
 */
import type { ViewFactory } from 'wdc-cube-solid';
import { BreedsScope } from 'petshop-frontend-presentation/breeds';
import { BreedsView } from './v-breeds/v-breeds';
import './breeds.css';

export { BreedsView } from './v-breeds/v-breeds';

/** Registers the breed views. */
export function registerViews(rv: typeof ViewFactory.register): void {
  rv(BreedsScope, BreedsView);
}
