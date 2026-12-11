/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The pet shop presentation: what the renderer uses at startup. The screens come from the subpaths
 * (`petshop-frontend-presentation/root`, `/schedule`, `/customers`...).
 */
export { apiSession, FileSaver, HttpClient, type SaveFile } from './infra/index';
export { I18n, LOCALE_NAMES, LOCALES, t, type Locale, type MessageKey } from './i18n/index';
export { RootKeys, RootPresenter } from './modules/index';
