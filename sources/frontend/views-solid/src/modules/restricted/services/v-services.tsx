/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Serviços: abas por categoria, reajuste percentual, tabela de duração e preços por porte editada célula a
 * célula (duplo clique), com as alterações pendentes destacadas até gravar; e o diálogo de serviço novo.
 */
import type { ViewFactory } from 'wdc-cube-solid';
import { ServiceNewScope, ServicesScope } from 'petshop-frontend-presentation/services';
import { ServicesView } from './v-services/v-services';
import { ServiceNewView } from './v-services/v-service-new';
import './services.css';

export { ServicesView } from './v-services/v-services';
export { ServiceNewView } from './v-services/v-service-new';

/** Registra as views de serviços. */
export function registerViews(rv: typeof ViewFactory.register): void {
  rv(ServicesScope, ServicesView);
  rv(ServiceNewScope, ServiceNewView);
}
