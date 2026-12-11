/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * A casca da loja: barra da marca (menu, unidade, tour, usuário, sair), menu de seções e o corpo da seção.
 */
import type { ViewFactory } from 'wdc-cube-solid';
import { RestrictedScope } from 'petshop-frontend-presentation/restricted';
import { RestrictedView } from './v-restricted/v-restricted';
import './restricted.css';

export { RestrictedView } from './v-restricted/v-restricted';

/** Registra as views da casca. */
export function registerViews(rv: typeof ViewFactory.register): void {
  rv(RestrictedScope, RestrictedView);
}
