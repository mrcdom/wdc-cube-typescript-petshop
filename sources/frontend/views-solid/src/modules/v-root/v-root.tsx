/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { Show, type Element } from 'solid-js';
import type { ViewProps } from 'wdc-cube-solid';
import { RootScope } from 'petshop-frontend-presentation/root';
import { Slot } from '../../components/slot';
import { DialogFrame } from '../../components/ui';

/**
 * Window size of each dialog place, by scope class (a view concern: the presentation knows nothing about
 * widths). The modules register theirs in `registerViews`; the default is `md`.
 */
export const DIALOG_SIZES = new Map<abstract new (...args: never[]) => unknown, 'sm' | 'md' | 'lg'>();

/** The root. */
export function RootView(props: ViewProps<RootScope>): Element {
  return (
    <div class="root">
      <Slot scope={props.scope.body} />
      {/* the dialog mirrors the slot: the "X" only requests (onClose); who closes is the presenter */}
      <Show when={props.scope.dialog}>
        {(dialog) => (
          <DialogFrame title={dialog().title} onClose={() => void dialog().onClose()} size={DIALOG_SIZES.get(dialog().constructor as never) ?? 'md'}>
            <Slot scope={dialog()} />
          </DialogFrame>
        )}
      </Show>
      {/* on top of the dialog: an alert raised from inside a dialog stays in front of it */}
      <Show when={props.scope.alert}>{(alert) => <Slot scope={alert()} />}</Show>
    </div>
  );
}
