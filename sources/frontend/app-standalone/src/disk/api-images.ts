/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The images the API serves, in the disk build: an `<img src="./api/...">` (a generated drawing, a signed photo
 * address) would make the browser look for a file on the disk. The bridge takes such an address before the browser
 * sees it, shows a transparent pixel, asks the in-page API for the image and shows it through a blob address. The
 * presentation and the views keep the API's addresses: only this platform layer knows that the API lives in the page.
 *
 * Where it takes the address: the `src` the views set (`setAttribute('src', …)`, as Solid does, or the `src`
 * property), so the browser never starts loading the missing file; and, as a backstop, a `MutationObserver` for the
 * images that arrive by other ways (parsed HTML).
 */
import { onApiWrite, type PageApi } from './page-api';

/** A transparent pixel, shown while the API answers (so the browser does not look for the file). */
const PIXEL = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
/** The attribute that keeps the API address of an image the bridge took over. */
const API_SRC = 'data-api-src';

/** Starts the bridge for the whole document. */
export function bridgeApiImages(api: PageApi): void {
  // one blob per address (the same drawing repeats down a list); a write may change what an address shows
  let cache = new Map<string, Promise<string>>();
  onApiWrite(() => (cache = new Map()));

  const setAttribute = Element.prototype.setAttribute;
  const srcProperty = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src')!;

  const blobOf = (address: string): Promise<string> => {
    let loading = cache.get(address);
    if (!loading) {
      loading = api.fetch(address).then(async (response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return URL.createObjectURL(await response.blob());
      });
      loading.catch(() => cache.delete(address));
      cache.set(address, loading);
    }
    return loading;
  };

  const show = async (img: HTMLImageElement, address: string) => {
    try {
      const blob = await blobOf(address);
      if (img.getAttribute(API_SRC) === address) setAttribute.call(img, 'src', blob);
    } catch {
      // as a missing file would: the view's own error handling (`onError`) takes over
      if (img.getAttribute(API_SRC) === address) img.dispatchEvent(new Event('error'));
    }
  };

  /** Takes over an API address for the image; `false` if it is not one (the caller sets it as usual). */
  const take = (img: HTMLImageElement, address: string): boolean => {
    if (!api.owns(address) || img.closest('[contenteditable="true"]')) return false;
    setAttribute.call(img, API_SRC, address);
    setAttribute.call(img, 'src', PIXEL);
    void show(img, address);
    return true;
  };

  Element.prototype.setAttribute = function (this: Element, name: string, value: string) {
    if (this instanceof HTMLImageElement && name.toLowerCase() === 'src' && take(this, String(value))) return;
    setAttribute.call(this, name, value);
  };
  Object.defineProperty(HTMLImageElement.prototype, 'src', {
    ...srcProperty,
    set(this: HTMLImageElement, value: string) {
      if (!take(this, String(value))) srcProperty.set!.call(this, value);
    },
  });

  // the backstop: images whose address arrived some other way
  const scan = (node: Node) => {
    const visit = (img: HTMLImageElement) => {
      const address = img.getAttribute('src');
      if (address && address !== PIXEL) take(img, address);
    };
    if (node instanceof HTMLImageElement) visit(node);
    else if (node instanceof Element) node.querySelectorAll('img[src]').forEach((img) => visit(img as HTMLImageElement));
  };
  new MutationObserver((records) => {
    for (const record of records) {
      if (record.type === 'attributes') scan(record.target);
      else record.addedNodes.forEach(scan);
    }
  }).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['src'] });
  scan(document.documentElement);
}
