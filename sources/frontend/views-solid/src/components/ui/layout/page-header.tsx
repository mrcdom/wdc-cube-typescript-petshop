/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Page header.
 */
import { Show, type Element } from 'solid-js';

/** Page header: title, subtitle and actions on the right. */
export function PageHeader(props: { title: string; subtitle?: string | undefined; actions?: Element; children?: Element }): Element {
  return (
    <header class="page-header">
      <div class="page-header-text">
        <h1 class="page-title">{props.title}</h1>
        <Show when={props.subtitle}>
          <p class="page-subtitle">{props.subtitle}</p>
        </Show>
      </div>
      {props.children}
      <Show when={props.actions}>
        <div class="page-actions">{props.actions}</div>
      </Show>
    </header>
  );
}
