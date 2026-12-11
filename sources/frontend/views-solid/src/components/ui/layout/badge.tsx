/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Short badge.
 */
import { type Element } from 'solid-js';

export type Tone = 'ok' | 'warn' | 'danger' | 'info' | 'neutral' | 'brand';

/** Short badge ("Active", "Sent"). */
export function Badge(props: { tone?: Tone; children?: Element }): Element {
  return <span class={['badge', `badge-${props.tone ?? 'neutral'}`]}>{props.children}</span>;
}
