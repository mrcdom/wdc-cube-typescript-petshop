/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Raças: a árvore espécie → grupo → raça (com contagens), a árvore radial centrada no nó escolhido (clicar num
 * nó o traz ao centro; o caminho acima volta) e o painel da raça em foco.
 */
import type { ViewFactory } from 'wdc-cube-solid';
import { BreedsScope } from 'petshop-frontend-presentation/breeds';
import { BreedsView } from './v-breeds/v-breeds';
import './breeds.css';

export { BreedsView } from './v-breeds/v-breeds';

/** Registra as views de raças. */
export function registerViews(rv: typeof ViewFactory.register): void {
  rv(BreedsScope, BreedsView);
}
