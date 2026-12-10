/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * A raiz: o corpo (a porta ou a casca) e as camadas modais — o diálogo-place e, por cima, o aviso.
 */
import { t } from 'petshop-frontend-presentation/i18n';
import { Show, type Element } from 'solid-js';
import type { ViewFactory, ViewProps } from 'wdc-cube-solid';
import { AlertScope, RootScope } from 'petshop-frontend-presentation/root';
import { Slot } from '../components/slot';
import { Button, DialogFrame } from '../components/ui';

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

/** Aviso ao usuário. */
export function AlertView(props: ViewProps<AlertScope>): Element {
  const tone = () => (props.scope.severity === 'error' ? 'danger' : props.scope.severity === 'warning' ? 'warn' : props.scope.severity === 'success' ? 'ok' : 'info');
  return (
    <DialogFrame
      title={props.scope.title || t('common.notice')}
      size="sm"
      role="alertdialog"
      onClose={() => void props.scope.onClose()}
      footer={
        <Button variant="primary" onClick={() => void props.scope.onClose()}>
          {t('components.ui.ok')}
        </Button>
      }
    >
      <p class={['alert-message', `tone-${tone()}`]}>{props.scope.message}</p>
    </DialogFrame>
  );
}

/** Registra as views da raiz. */
export function registerViews(rv: typeof ViewFactory.register): void {
  rv(RootScope, RootView);
  rv(AlertScope, AlertView);
}
