/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * A grid's scroll region reachable by the keyboard while it scrolls (WCAG 2.1.1, axe `scrollable-region-focusable`):
 * a narrow grid (the point of sale's cart) scrolls sideways, and with no row it holds nothing to focus, so only the
 * region itself can take the arrows. A tab stop only while its content overflows: a grid that fits adds none.
 */

/** Follows the region's size and content; the returned function stops following. */
export function focusableWhileScrolling(region: HTMLElement): () => void {
  const update = () => {
    const scrolls = region.scrollWidth > region.clientWidth + 1 || region.scrollHeight > region.clientHeight + 1;
    if (scrolls) region.tabIndex = 0;
    else region.removeAttribute('tabindex');
  };
  const observer = new ResizeObserver(update);
  observer.observe(region);
  const content = new MutationObserver(update);
  content.observe(region, { childList: true, subtree: true });
  update();
  return () => {
    observer.disconnect();
    content.disconnect();
  };
}
