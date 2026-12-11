/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Apresentação do pet shop: o que o renderer usa na partida. As telas vêm dos subcaminhos
 * (`petshop-frontend-presentation/root`, `/schedule`, `/customers`...).
 */
export { apiSession, FileSaver, HttpClient, type SaveFile } from './infra/index';
export { I18n, LOCALE_NAMES, LOCALES, t, type Locale, type MessageKey } from './i18n/index';
export { RootKeys, RootPresenter } from './modules/index';
