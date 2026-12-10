/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * O contexto de dados de um pedido: o idioma em que os repositórios entregam e gravam os textos traduzíveis, o
 * relógio da demonstração (hoje e agora) e o usuário. O roteador monta um por pedido (`PetshopBackend.open`); no
 * worker os pedidos são atendidos um de cada vez, no Nest ele viaja num `AsyncLocalStorage`.
 */
import type { User } from 'petshop-contract';
import type { Locale } from '../i18n/i18n';

/** Contexto de dados de um pedido. */
export interface DataContext {
  /** Idioma do pedido (`Accept-Language`): os textos traduzíveis chegam e são gravados nele. */
  readonly locale: Locale;
  /** Hoje, `AAAA-MM-DD` (relógio da demonstração; os testes o fixam). */
  today(): string;
  /** Agora, `AAAA-MM-DDTHH:MM`, para registros novos. */
  now(): string;
  /** Usuário do token; `null` nas rotas públicas e antes da autenticação. */
  readonly user: User | null;
}
