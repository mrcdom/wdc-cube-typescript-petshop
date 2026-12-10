/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Grupo de campos com legenda.
 */
import { type Element } from 'solid-js';

/** Grupo de campos com legenda. */
export function Fieldset(props: { legend: string; class?: string; children?: Element }): Element {
  return (
    <fieldset class={['fieldset', props.class]}>
      <legend class="fieldset-legend">{props.legend}</legend>
      {props.children}
    </fieldset>
  );
}
