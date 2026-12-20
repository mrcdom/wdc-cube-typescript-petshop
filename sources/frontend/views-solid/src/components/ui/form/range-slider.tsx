/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Range with two thumbs.
 */
import { Slider as KSlider } from '@kobalte/core/slider';
import { createSignal, Show, type Element } from 'solid-js';
import { I18n, t } from 'petshop-frontend-presentation/i18n';

export type RangeSliderProps = {
  label?: string;
  min: number;
  max: number;
  step?: number;
  /** The range in use. */
  value: { min: number; max: number };
  /** Range text (comes from the scope, the same as the filter chip's). */
  valueLabel?: string;
  /** Picked range, when the control is released. */
  onCommit: (range: { min: number; max: number }) => void;
  class?: string;
};

/** Range with two thumbs. While dragging, only the view changes; on release, it asks for the new range. */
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
        {/* no `KSlider.Input`: the range is no form field, and a native input inside the thumb (role slider) is an
            interactive control nested in another (axe nested-interactive); the thumb itself takes the keys */}
        <KSlider.Thumb class="range-thumb" aria-label={t('components.ui.minimum')} />
        <KSlider.Thumb class="range-thumb" aria-label={t('components.ui.maximum')} />
      </KSlider.Track>
    </KSlider>
  );
}
