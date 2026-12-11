/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The root: the body (the door or the shell) and the modal layers — the dialog place and, on top, the alert.
 */
import type { ViewFactory } from 'wdc-cube-solid';
import { AlertScope, RootScope } from 'petshop-frontend-presentation/root';
import { RootView } from './v-root/v-root';
import { AlertView } from './v-root/v-alert';

export { DIALOG_SIZES, RootView } from './v-root/v-root';
export { AlertView } from './v-root/v-alert';

/** Registers the root views. */
export function registerViews(rv: typeof ViewFactory.register): void {
  rv(RootScope, RootView);
  rv(AlertScope, AlertView);
}
