/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Card.
 */
import { Show, type Element } from 'solid-js';

/** Card with an optional title and actions in the corner. */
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
