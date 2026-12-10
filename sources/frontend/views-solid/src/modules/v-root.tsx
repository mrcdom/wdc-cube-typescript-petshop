/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * A raiz: o corpo (a porta ou a casca) e as camadas modais — o diálogo-place e, por cima, o aviso.
 */
import type { ViewFactory } from 'wdc-cube-solid';
import { AlertScope, RootScope } from 'petshop-frontend-presentation/root';
import { RootView } from './v-root/v-root';
import { AlertView } from './v-root/v-alert';


export { DIALOG_SIZES, RootView } from './v-root/v-root';
export { AlertView } from './v-root/v-alert';

/** Registra as views da raiz. */
export function registerViews(rv: typeof ViewFactory.register): void {
  rv(RootScope, RootView);
  rv(AlertScope, AlertView);
}
