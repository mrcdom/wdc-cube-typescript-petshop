/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The pet shop REST API as actions. See docs/plan-action-api.md.
 */
export * from './rest_types';
export * from './rest_error';
export { RestAction, RestUrlAction, type OutcomeFields, type QueryValue, type RestActionClass } from './rest_action';
export { HttpClient, type HttpTransport } from './http/HttpClient';
export { fetchTransport } from './http/fetch-client';

// :: Subjects
export * from './session/index';
export * from './files/index';
export * from './units/index';
export * from './demo/index';
export * from './campaigns/index';
export * from './reports/index';
export * from './schedule/index';
export * from './sales/index';
export * from './cash/index';
export * from './customers/index';
export * from './pets/index';
export * from './catalog/index';
export * from './stock/index';
export * from './suppliers/index';
