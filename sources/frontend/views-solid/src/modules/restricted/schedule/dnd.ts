/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Dragging a visit to another column or another time, with `@atlaskit/pragmatic-drag-and-drop`
 * (Apache-2.0): framework-agnostic, it binds to DOM elements and reports through callbacks — the same pattern as the
 * wdc-cube showcase. It uses the browser's native drag, which on touch starts with a long press.
 *
 * What reaches the presentation is the visit id and the minute of the day where the card was dropped; no pointer,
 * element or drag. The cleanups are registered by the hook, in the component body (Solid 2 refuses
 * `onCleanup` inside a ref).
 */
import { autoScrollForElements } from '@atlaskit/pragmatic-drag-and-drop-auto-scroll/element';
import { combine } from '@atlaskit/pragmatic-drag-and-drop/combine';
import { draggable, dropTargetForElements } from '@atlaskit/pragmatic-drag-and-drop/element/adapter';
import { preserveOffsetOnSource } from '@atlaskit/pragmatic-drag-and-drop/utils/preserve-offset-on-source';
import { setCustomNativeDragPreview } from '@atlaskit/pragmatic-drag-and-drop/element/set-custom-native-drag-preview';
import { createSignal, onCleanup, type Accessor } from 'solid-js';

/** What travels in the drag: the visit and where, on the card, it was grabbed (px from the top). */
type Payload = { visitId: number; grabY: number };

const isPayload = (data: Record<string | symbol, unknown>): data is Payload => typeof data['visitId'] === 'number' && typeof data['grabY'] === 'number';

/** Makes a card draggable (when `movable`), and says while it is being dragged. */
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
      // the preview comes from the point where the card was grabbed, without jumping to the corner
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
 * Makes a column a drop target. On drop, converts the pointer position (minus the point where the card was grabbed)
 * into minutes from the top of the column and hands it to the owner.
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

/** The area that scrolls by itself when the card gets near the edge. */
export function useAutoScroll() {
  let stop: (() => void) | undefined;
  onCleanup(() => stop?.());
  let frame = 0;
  onCleanup(() => cancelAnimationFrame(frame));
  // in the ref the element is not in the document yet (without the CSS `overflow`): bind on the next frame
  return (element: HTMLElement) => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      stop?.();
      stop = combine(autoScrollForElements({ element, canScroll: ({ source }) => isPayload(source.data) }));
    });
  };
}
