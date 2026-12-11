/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { Show, type Element } from 'solid-js';
import type { ViewProps } from 'wdc-cube-solid';
import { PosReceiptScope } from 'petshop-frontend-presentation/pos';
import { t } from 'petshop-frontend-presentation/i18n';
import { Button } from '../../../../components/ui';

/** Recibo (diálogo), com impressão. */
export function PosReceiptView(props: ViewProps<PosReceiptScope>): Element {
  const s = props.scope;
  let frame: HTMLIFrameElement | undefined;
  return (
    <div class="stack">
      <Show when={s.error}>
        <p class="form-error" role="alert">
          {s.error}{' '}
          <Button size="sm" onClick={() => void s.onRetry()}>
            {t('pos.retry')}
          </Button>
        </p>
      </Show>
      <Show when={s.html} fallback={<p class="muted">{s.loading ? t('pos.receipt.generating') : ''}</p>}>
        {/* sandbox sem scripts: o recibo é HTML gerado pela API, só para ler e imprimir */}
        <iframe ref={(el) => (frame = el)} class="receipt-frame" title={t('pos.receipt.title')} sandbox="allow-modals allow-same-origin" srcdoc={s.html} />
      </Show>
      <div class="form-actions">
        <Button disabled={!s.html} onClick={() => frame?.contentWindow?.print()}>
          {t('pos.receipt.print')}
        </Button>
        <Button variant="primary" onClick={() => void s.onClose()}>
          {t('pos.receipt.newSale')}
        </Button>
      </div>
    </div>
  );
}
