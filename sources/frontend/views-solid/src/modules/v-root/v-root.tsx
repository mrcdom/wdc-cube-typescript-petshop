/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 */
import { Show, type Element } from 'solid-js';
import type { ViewProps } from 'wdc-cube-solid';
import { RootScope } from 'petshop-frontend-presentation/root';
import { Slot } from '../../components/slot';
import { DialogFrame } from '../../components/ui';

/**
 * Tamanho da janela de cada diálogo-place, por classe de scope (assunto da view: a apresentação não sabe de
 * larguras). Os módulos registram os seus em `registerViews`; o padrão é `md`.
 */
export const DIALOG_SIZES = new Map<abstract new (...args: never[]) => unknown, 'sm' | 'md' | 'lg'>();

/** A raiz. */
export function RootView(props: ViewProps<RootScope>): Element {
  return (
    <div class="root">
      <Slot scope={props.scope.body} />
      {/* o diálogo é o espelho do slot: o "X" só pede (onClose); quem fecha é o presenter */}
      <Show when={props.scope.dialog}>
        {(dialog) => (
          <DialogFrame title={dialog().title} onClose={() => void dialog().onClose()} size={DIALOG_SIZES.get(dialog().constructor as never) ?? 'md'}>
            <Slot scope={dialog()} />
          </DialogFrame>
        )}
      </Show>
      {/* por cima do diálogo: um aviso levantado de dentro de um diálogo fica à frente dele */}
      <Show when={props.scope.alert}>{(alert) => <Slot scope={alert()} />}</Show>
    </div>
  );
}
