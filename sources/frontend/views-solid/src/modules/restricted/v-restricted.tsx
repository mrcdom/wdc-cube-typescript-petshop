/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The store shell: brand bar (menu, unit, tour, user, sign out), section menu and the section body.
 */
import type { ViewFactory } from 'wdc-cube-solid';
import { RestrictedScope } from 'petshop-frontend-presentation/restricted';
import { RestrictedView } from './v-restricted/v-restricted';
import './restricted.css';

export { RestrictedView } from './v-restricted/v-restricted';

/** Registers the shell views. */
export function registerViews(rv: typeof ViewFactory.register): void {
  rv(RestrictedScope, RestrictedView);
}
