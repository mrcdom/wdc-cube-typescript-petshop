/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Área de soltar arquivos.
 */
import { createSignal, Show, type Element } from 'solid-js';
import { t } from 'petshop-frontend-presentation/i18n';
import { Icon } from '../icon/icon';

export type DropzoneProps = {
  text: string;
  accept?: string;
  multiple?: boolean;
  disabled?: boolean;
  /** Tamanho máximo por arquivo, em bytes; os maiores são recusados com aviso. */
  maxBytes?: number;
  onFiles: (files: File[]) => void;
  class?: string;
};

/** Área de soltar arquivos (ou clicar para escolher). */
export function Dropzone(props: DropzoneProps): Element {
  const [over, setOver] = createSignal(false);
  const [refused, setRefused] = createSignal('');
  let input!: HTMLInputElement;
  const take = (list: FileList | null | undefined) => {
    if (!list || props.disabled) return;
    const files = [...list];
    const big = props.maxBytes ? files.filter((file) => file.size > props.maxBytes!) : [];
    setRefused(big.length ? t('components.ui.tooBig', { files: big.map((file) => file.name).join(', ') }) : '');
    const ok = files.filter((file) => !big.includes(file));
    if (ok.length) props.onFiles(props.multiple ? ok : ok.slice(0, 1));
  };
  return (
    <div class={['dropzone-wrap', props.class]}>
      <button
        type="button"
        class={['dropzone', over() && 'dropzone-over']}
        disabled={props.disabled}
        onClick={() => input.click()}
        onDragOver={(event) => {
          event.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(event) => {
          event.preventDefault();
          setOver(false);
          take(event.dataTransfer?.files);
        }}
      >
        <Icon name="upload" size={26} />
        <span>{props.text}</span>
      </button>
      <input
        ref={(el) => (input = el)}
        type="file"
        hidden
        accept={props.accept}
        multiple={props.multiple}
        onChange={(event) => {
          take(event.currentTarget.files);
          event.currentTarget.value = '';
        }}
      />
      <Show when={refused()}>
        <span class="field-error">{refused()}</span>
      </Show>
    </div>
  );
}
