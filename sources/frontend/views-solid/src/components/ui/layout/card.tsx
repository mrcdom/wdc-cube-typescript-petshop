/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Cartão.
 */
import { Show, type Element } from 'solid-js';

/** Cartão com título opcional e ações no canto. */
export function Card(props: { title?: string | undefined; actions?: Element; class?: string; children?: Element }): Element {
  return (
    <section class={['card', props.class]}>
      <Show when={props.title || props.actions}>
        <header class="card-header">
          <h2 class="card-title">{props.title}</h2>
          <div class="spacer" />
          {props.actions}
        </header>
      </Show>
      {props.children}
    </section>
  );
}
