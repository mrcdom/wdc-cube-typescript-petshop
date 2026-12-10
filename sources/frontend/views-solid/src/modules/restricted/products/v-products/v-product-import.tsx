/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 */
import { For, Show, type Element } from 'solid-js';
import { t } from 'petshop-frontend-presentation/i18n';
import type { ViewProps } from 'wdc-cube-solid';
import { ProductImportScope } from 'petshop-frontend-presentation/products';
import { Button, Dropzone, Icon } from '../../../../components/ui';

/** Importação de planilha (diálogo). */
export function ProductImportView(props: ViewProps<ProductImportScope>): Element {
  const s = props.scope;
  return (
    <div class="stack">
      <Show when={s.failure}>
        <p class="form-error" role="alert">
          {s.failure}
        </p>
      </Show>

      <Show when={s.phase === 'escolher'}>
        <p>{t('products.import.intro')}</p>
        <table class="import-columns">
          <tbody>
            <For each={s.columns}>
              {(column) => (
                <tr>
                  <th>
                    <code>{column.name}</code>
                    {column.required ? ' *' : ''}
                  </th>
                  <td>{column.note}</td>
                </tr>
              )}
            </For>
          </tbody>
        </table>
        <Dropzone text={t('products.import.drop')} accept=".csv,text/csv" maxBytes={2_000_000} onFiles={(files) => void s.onFile(files[0]!.name, files[0]!)} />
        <div class="form-actions">
          <Button variant="ghost" onClick={() => void s.onTemplate()}>
            {t('products.import.template')}
          </Button>
          <div class="spacer" />
          <Button onClick={() => void s.onClose()}>{t('common.close')}</Button>
        </div>
      </Show>

      <Show when={s.phase === 'enviando'}>
        <div class="stack import-progress" role="status" aria-live="polite">
          <strong>{s.status}</strong>
          <progress class="progress" max={100} value={s.progress} />
        </div>
        <div class="form-actions">
          <Button onClick={() => void s.onStopWatching()}>{t('products.import.keepImporting')}</Button>
        </div>
      </Show>

      <Show when={s.phase === 'concluido' || s.phase === 'falhou'}>
        <Show when={s.phase === 'concluido'}>
          <p class="import-summary">
            <Icon name="check" /> {s.fileName}: {s.summary}.
          </p>
        </Show>
        <Show when={s.errors.length}>
          <div class="import-errors">
            <div class="field-label">{t('products.import.rejectedTitle')}</div>
            <ul>
              <For each={s.errors}>
                {(error) => (
                  <li>
                    <strong>{t('products.import.line', { line: error.line })}</strong> — {error.message}
                  </li>
                )}
              </For>
            </ul>
          </div>
        </Show>
        <div class="form-actions">
          <Button onClick={() => void s.onRestart()}>{t('products.import.another')}</Button>
          <Button variant="primary" onClick={() => void s.onClose()}>
            {t('common.close')}
          </Button>
        </div>
      </Show>
    </div>
  );
}
