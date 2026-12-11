/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { t } from 'petshop-frontend-presentation/i18n';
import { type Element } from 'solid-js';
import type { ViewProps } from 'wdc-cube-solid';
import { AlertScope } from 'petshop-frontend-presentation/root';
import { Button, DialogFrame } from '../../components/ui';

/** Alert to the user. */
export function AlertView(props: ViewProps<AlertScope>): Element {
  const tone = () =>
    props.scope.severity === 'error' ? 'danger' : props.scope.severity === 'warning' ? 'warn' : props.scope.severity === 'success' ? 'ok' : 'info';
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
