/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Services: tabs per category, percentage adjustment, table of duration and prices per size edited cell by
 * cell (double click), with the pending changes highlighted until saved; and the new service dialog.
 */
import type { ViewFactory } from 'wdc-cube-solid';
import { ServiceNewScope, ServicesScope } from 'petshop-frontend-presentation/services';
import { ServicesView } from './v-services/v-services';
import { ServiceNewView } from './v-services/v-service-new';
import './services.css';

export { ServicesView } from './v-services/v-services';
export { ServiceNewView } from './v-services/v-service-new';

/** Registers the service views. */
export function registerViews(rv: typeof ViewFactory.register): void {
  rv(ServicesScope, ServicesView);
  rv(ServiceNewScope, ServiceNewView);
}
