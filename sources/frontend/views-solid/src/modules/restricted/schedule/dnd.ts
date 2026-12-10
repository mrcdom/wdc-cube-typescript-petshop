/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Arrastar um atendimento para outra coluna ou outro horário, com o `@atlaskit/pragmatic-drag-and-drop`
 * (Apache-2.0): agnóstico de framework, liga-se aos elementos do DOM e avisa por callbacks — o mesmo padrão do
 * showcase do wdc-cube. Usa o arrastar nativo do navegador, que no toque começa com o toque longo.
 *
 * O que chega à apresentação é o id do atendimento e o minuto do dia onde o cartão foi solto; nada de ponteiro,
 * elemento ou arrasto. As limpezas são registradas pelo gancho, no corpo do componente (o Solid 2 recusa
 * `onCleanup` dentro de um ref).
 */
import { autoScrollForElements } from '@atlaskit/pragmatic-drag-and-drop-auto-scroll/element';
import { combine } from '@atlaskit/pragmatic-drag-and-drop/combine';
import { draggable, dropTargetForElements } from '@atlaskit/pragmatic-drag-and-drop/element/adapter';
import { preserveOffsetOnSource } from '@atlaskit/pragmatic-drag-and-drop/utils/preserve-offset-on-source';
import { setCustomNativeDragPreview } from '@atlaskit/pragmatic-drag-and-drop/element/set-custom-native-drag-preview';
import { createSignal, onCleanup, type Accessor } from 'solid-js';

/** O que viaja no arrasto: o atendimento e onde, no cartão, ele foi pego (px a partir do topo). */
type Payload = { visitId: number; grabY: number };

const isPayload = (data: Record<string | symbol, unknown>): data is Payload => typeof data['visitId'] === 'number' && typeof data['grabY'] === 'number';

/** Torna um cartão arrastável (quando `movable`), e diz enquanto ele é arrastado. */
export function useDraggableVisit(visitId: () => number, movable: () => boolean) {
  const [dragging, setDragging] = createSignal(false);
  let stop: (() => void) | undefined;
  onCleanup(() => stop?.());

  const attach = (element: HTMLElement) => {
    stop?.();
    stop = draggable({
      element,
      canDrag: () => movable(),
      getInitialData: ({ input }) => ({ visitId: visitId(), grabY: input.clientY - element.getBoundingClientRect().top }),
      // a prévia sai do ponto onde o cartão foi pego, sem saltar para o canto
      onGenerateDragPreview: ({ nativeSetDragImage, location }) =>
        setCustomNativeDragPreview({
          nativeSetDragImage,
          getOffset: preserveOffsetOnSource({ element, input: location.current.input }),
          render: ({ container }) => {
            const clone = element.cloneNode(true) as HTMLElement;
            clone.style.cssText = `position: static; width: ${element.offsetWidth}px; height: ${element.offsetHeight}px; transform: none;`;
            container.append(clone);
          },
        }),
      onDragStart: () => setDragging(true),
      onDrop: () => setDragging(false),
    });
  };

  return { attach, dragging: dragging as Accessor<boolean> };
}

/**
 * Torna uma coluna alvo de soltar. Ao soltar, converte a posição do ponteiro (menos o ponto onde o cartão foi pego)
 * em minutos a partir do topo da coluna e devolve ao dono.
 */
export function useDropColumn(canDrop: () => boolean, pxPerMinute: number, onReceive: (visitId: number, minutesFromTop: number) => void) {
  const [over, setOver] = createSignal(false);
  let stop: (() => void) | undefined;
  onCleanup(() => stop?.());

  const attach = (element: HTMLElement) => {
    stop?.();
    stop = dropTargetForElements({
      element,
      canDrop: ({ source }) => canDrop() && isPayload(source.data),
      onDragEnter: () => setOver(true),
      onDragLeave: () => setOver(false),
      onDrop: ({ source, location }) => {
        setOver(false);
        if (!isPayload(source.data)) return;
        const top = element.getBoundingClientRect().top;
        onReceive(source.data.visitId, (location.current.input.clientY - top - source.data.grabY) / pxPerMinute);
      },
    });
  };

  return { attach, over: over as Accessor<boolean> };
}

/** A área que rola sozinha quando o cartão chega perto da borda. */
export function useAutoScroll() {
  let stop: (() => void) | undefined;
  onCleanup(() => stop?.());
  let frame = 0;
  onCleanup(() => cancelAnimationFrame(frame));
  // no ref o elemento ainda não está no documento (sem o `overflow` do CSS): liga no quadro seguinte
  return (element: HTMLElement) => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      stop?.();
      stop = combine(autoScrollForElements({ element, canScroll: ({ source }) => isPayload(source.data) }));
    });
  };
}
