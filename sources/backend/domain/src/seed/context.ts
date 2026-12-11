/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * O que todos os geradores recebem: a data-âncora (o "hoje" da base), o período gerado e um gerador
 * aleatório por domínio.
 */
import { addDays, at } from '../util/dates';
import { Rng } from '../util/random';

/** Semente fixa da demonstração. */
export const SEED = 'patas-e-cia';

/** Versão da geração: mudou a forma dos dados, muda o número (o diário antigo é descartado). */
export const SEED_VERSION = 4;

/** Contexto da geração. */
export interface SeedContext {
  /** Data-âncora (`AAAA-MM-DD`). */
  anchor: string;
  /** O instante "agora" da base: a âncora às 11:00 (o dia já começou, ainda há horários livres). */
  now: string;
  /** Primeiro dia gerado (6 meses antes da âncora). */
  first: string;
  /** Último dia da agenda (1 mês depois da âncora). */
  last: string;
  /** Gerador do domínio. */
  rng(domain: string): Rng;
}

/** Monta o contexto para uma âncora. */
export function seedContext(anchor: string, seed = SEED): SeedContext {
  return {
    anchor,
    now: at(anchor, 11 * 60),
    first: addDays(anchor, -182),
    last: addDays(anchor, 31),
    rng: (domain) => new Rng(`${seed}:${domain}`),
  };
}
