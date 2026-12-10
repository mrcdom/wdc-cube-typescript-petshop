/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Selo curto.
 */
import { type Element } from 'solid-js';

export type Tone = 'ok' | 'warn' | 'danger' | 'info' | 'neutral' | 'brand';

/** Selo curto ("Ativo", "Enviada"). */
export function Badge(props: { tone?: Tone; children?: Element }): Element {
  return <span class={['badge', `badge-${props.tone ?? 'neutral'}`]}>{props.children}</span>;
}
