/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { For, Show, type Element } from 'solid-js';
import { type PedigreeItem } from 'petshop-frontend-presentation/pet-record';

/** A node of the pedigree tree and, to the right, the parents. */
export function PedigreeNode(props: { item: PedigreeItem; onOpen: (id: number) => void }): Element {
  const item = () => props.item;
  return (
    <div class="ped-branch">
      <button
        type="button"
        class={['ped-node', `ped-${item().sex}`]}
        disabled={item().petId === undefined}
        onClick={() => item().petId !== undefined && props.onOpen(item().petId!)}
      >
        <Show when={item().photoUrl}>
          <img src={item().photoUrl} alt="" />
        </Show>
        <span class="ped-text">
          <span class="ped-role">{item().role}</span>
          <strong>{item().name}</strong>
          <span class="ped-detail">{item().detail}</span>
        </span>
      </button>
      <Show when={item().parents.length}>
        <div class="ped-parents">
          <For each={item().parents}>{(parent) => <PedigreeNode item={parent} onOpen={props.onOpen} />}</For>
        </div>
      </Show>
    </div>
  );
}
