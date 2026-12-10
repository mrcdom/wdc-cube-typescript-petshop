/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Campo de data, grupo de opções (rádio), alternância segmentada e área de soltar arquivos.
 */
import { RadioGroup as KRadioGroup } from '@kobalte/core/radio-group';
import { Slider as KSlider } from '@kobalte/core/slider';
import { createSignal, For, Show, type Element } from 'solid-js';
import { Icon } from './icon';
import { I18n, t } from 'petshop-frontend-presentation/i18n';

export type DateFieldProps = {
  label?: string;
  /** Data ISO (`aaaa-mm-dd`) ou vazio. */
  value: string;
  onChange: (date: Date | null) => void;
  max?: string;
  min?: string;
  error?: string | undefined;
  readOnly?: boolean;
  class?: string;
};

/** Data: o seletor nativo do navegador (acessível e localizado), devolvendo `Date` ao meio-dia local. */
export function DateField(props: DateFieldProps): Element {
  return (
    <label class={['field', props.class]} data-invalid={props.error ? '' : undefined}>
      <Show when={props.label}>
        <span class="field-label">{props.label}</span>
      </Show>
      <input
        class="input"
        type="date"
        value={props.value}
        min={props.min}
        max={props.max}
        readonly={props.readOnly}
        onChange={(event) => {
          const iso = event.currentTarget.value;
          props.onChange(iso ? new Date(`${iso}T12:00:00`) : null);
        }}
      />
      <Show when={props.error}>
        <span class="field-error">{props.error}</span>
      </Show>
    </label>
  );
}

export type ChoiceOption = { value: string; label: string };

/** Grupo de rádios em linha. */
export function RadioGroup(props: {
  label?: string;
  options: readonly ChoiceOption[];
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  class?: string;
}): Element {
  return (
    <KRadioGroup class={['radio-group', props.class]} value={props.value} onChange={props.onChange} disabled={props.disabled}>
      <Show when={props.label}>
        <KRadioGroup.Label class="field-label">{props.label}</KRadioGroup.Label>
      </Show>
      <div class="radio-items">
        <For each={props.options}>
          {(option) => (
            <KRadioGroup.Item value={option.value} class="radio">
              <KRadioGroup.ItemInput class="radio-input" />
              <KRadioGroup.ItemControl class="radio-control">
                <KRadioGroup.ItemIndicator class="radio-dot" />
              </KRadioGroup.ItemControl>
              <KRadioGroup.ItemLabel class="radio-label">{option.label}</KRadioGroup.ItemLabel>
            </KRadioGroup.Item>
          )}
        </For>
      </div>
    </KRadioGroup>
  );
}

/** Alternância segmentada (Cartões | Grade). */
export function Segmented(props: { options: readonly ChoiceOption[]; value: string; onChange: (value: string) => void; ariaLabel?: string }): Element {
  return (
    <div class="segmented" role="radiogroup" aria-label={props.ariaLabel}>
      <For each={props.options}>
        {(option) => (
          <button
            type="button"
            role="radio"
            aria-checked={option.value === props.value ? 'true' : 'false'}
            class={['segmented-item', option.value === props.value && 'segmented-on']}
            onClick={() => option.value !== props.value && props.onChange(option.value)}
          >
            {option.label}
          </button>
        )}
      </For>
    </div>
  );
}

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

export type RangeSliderProps = {
  label?: string;
  min: number;
  max: number;
  step?: number;
  /** A faixa em uso. */
  value: { min: number; max: number };
  /** Texto da faixa (vem do scope, igual ao do chip do filtro). */
  valueLabel?: string;
  /** Faixa escolhida, ao soltar o controle. */
  onCommit: (range: { min: number; max: number }) => void;
  class?: string;
};

/** Faixa com duas alças. Enquanto arrasta, só a view muda; ao soltar, pede a faixa nova. */
export function RangeSlider(props: RangeSliderProps): Element {
  const [dragging, setDragging] = createSignal<number[] | undefined>();
  const shown = () => dragging() ?? [props.value.min, props.value.max];
  const fmt = (n: number) => I18n.INSTANCE.number(n);
  return (
    <KSlider
      class={['range', props.class]}
      minValue={props.min}
      maxValue={props.max}
      step={props.step ?? 1}
      value={shown()}
      onChange={(value) => setDragging(value)}
      onChangeEnd={(value) => {
        setDragging(undefined);
        props.onCommit({ min: value[0]!, max: value[1]! });
      }}
    >
      <div class="range-head">
        <Show when={props.label}>
          <KSlider.Label class="field-label">{props.label}</KSlider.Label>
        </Show>
        <span class="range-value">{dragging() ? t('format.range', { min: fmt(shown()[0]!), max: fmt(shown()[1]!) }) : props.valueLabel}</span>
      </div>
      <KSlider.Track class="range-track">
        <KSlider.Fill class="range-fill" />
        <KSlider.Thumb class="range-thumb" aria-label={t('components.ui.minimum')}>
          <KSlider.Input />
        </KSlider.Thumb>
        <KSlider.Thumb class="range-thumb" aria-label={t('components.ui.maximum')}>
          <KSlider.Input />
        </KSlider.Thumb>
      </KSlider.Track>
    </KSlider>
  );
}
