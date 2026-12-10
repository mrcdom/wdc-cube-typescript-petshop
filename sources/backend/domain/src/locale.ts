/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Os idiomas dos dados: em que idioma os repositórios entregam e gravam os textos traduzíveis. As mensagens da API
 * (petshop-backend-resources, i18n) usam a mesma lista.
 */

/** Idiomas atendidos; o primeiro é o padrão. */
export const LOCALES = ['pt-BR', 'en-US', 'it-IT'] as const;
export type Locale = (typeof LOCALES)[number];
