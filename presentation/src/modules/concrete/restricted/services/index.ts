/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Superfície pública da área `services` (subcaminho do pacote).
 */
export { ServicesApi, type ServiceCategory, type ServiceDraft } from './services.api';
export { ServicesKeys } from './services.key';
export { ServicesPresenter } from './services.presenter';
export { ServicesScope, type CategoryTab } from './services.scope';
export * from './services-table';
export { ServiceNewKeys } from './new/service-new.key';
export { ServiceNewPresenter } from './new/service-new.presenter';
export { ServiceNewScope, type CategoryChoice } from './new/service-new.scope';
