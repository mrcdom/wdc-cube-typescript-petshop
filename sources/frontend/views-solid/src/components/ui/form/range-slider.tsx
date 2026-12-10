/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Faixa com duas alças.
 */
import { Slider as KSlider } from '@kobalte/core/slider';
import { createSignal, Show, type Element } from 'solid-js';
import { I18n, t } from 'petshop-frontend-presentation/i18n';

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
