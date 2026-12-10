/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 */
import { type Element } from 'solid-js';

/** Anel de progresso (SVG próprio). */
export function Ring(props: { ratio: number; label: string }): Element {
  const r = 52;
  const length = 2 * Math.PI * r;
  const shown = () => Math.min(1, Math.max(0, props.ratio));
  return (
    <svg class="ring" viewBox="0 0 128 128" role="img" aria-label={props.label}>
      <circle cx="64" cy="64" r={r} class="ring-track" />
      <circle
        cx="64"
        cy="64"
        r={r}
        class={['ring-fill', props.ratio >= 1 && 'ring-done']}
        stroke-dasharray={`${length * shown()} ${length}`}
        transform="rotate(-90 64 64)"
      />
      <text x="64" y="70" text-anchor="middle" class="ring-text">
        {Math.round(props.ratio * 100)}%
      </text>
    </svg>
  );
}
