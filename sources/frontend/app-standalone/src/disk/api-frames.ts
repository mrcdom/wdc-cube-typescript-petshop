/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The API images inside the documents the views show in an `<iframe srcdoc>` (the campaign preview with its banner,
 * the receipts), in the disk build: that inner document is out of reach of the page's image bridge, so the HTML is
 * rewritten as it is set. The API image addresses (`<img src="./api/...">`) first become a transparent pixel, and the
 * document is set again with each image as a data address once the in-page API answers.
 */
import { onApiWrite, type PageApi } from './page-api';

const PIXEL = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
/** The `src` of an `<img>` in HTML text: the part before the address, the address, the closing quote. */
const IMG_SRC = /(<img\b[^>]*?\bsrc\s*=\s*)(["'])(.*?)\2/gi;

function dataUrlOf(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    // `readAsDataURL` leaves a string in `result`
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

/** Undoes the HTML escaping of an attribute value (`&amp;` in the query string). */
function unescaped(value: string): string {
  const area = document.createElement('textarea');
  area.innerHTML = value;
  return area.value;
}

/** Starts the bridge for every `<iframe srcdoc>` of the page. */
export function bridgeApiFrames(api: PageApi): void {
  let cache = new Map<string, Promise<string>>();
  onApiWrite(() => (cache = new Map()));

  const dataOf = (address: string): Promise<string> => {
    let loading = cache.get(address);
    if (!loading) {
      loading = api.fetch(address).then(async (response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return dataUrlOf(await response.blob());
      });
      loading.catch(() => cache.delete(address));
      cache.set(address, loading);
    }
    return loading;
  };

  /** The API addresses of the HTML's images. */
  const addressesOf = (html: string) => [...html.matchAll(IMG_SRC)].map((match) => unescaped(match[3]!)).filter((address) => api.owns(address));

  /** The HTML with each API image address replaced (`undefined`: the pixel). */
  const rewrite = (html: string, resolved: Map<string, string>) =>
    html.replace(IMG_SRC, (whole, before: string, quote: string, raw: string) => {
      const address = unescaped(raw);
      return api.owns(address) ? `${before}${quote}${resolved.get(address) ?? PIXEL}${quote}` : whole;
    });

  const setAttribute = Element.prototype.setAttribute;
  const srcdocProperty = Object.getOwnPropertyDescriptor(HTMLIFrameElement.prototype, 'srcdoc')!;
  /** The HTML last asked for, per frame (an answer that arrives late does not overwrite a newer one). */
  const wanted = new WeakMap<HTMLIFrameElement, string>();

  const take = (frame: HTMLIFrameElement, html: string): boolean => {
    const addresses = addressesOf(html);
    if (!addresses.length) return false;
    wanted.set(frame, html);
    setAttribute.call(frame, 'srcdoc', rewrite(html, new Map()));
    void Promise.allSettled(addresses.map(async (address) => [address, await dataOf(address)] as const)).then((results) => {
      if (wanted.get(frame) !== html) return;
      const resolved = new Map(results.flatMap((result) => (result.status === 'fulfilled' ? [result.value] : [])));
      setAttribute.call(frame, 'srcdoc', rewrite(html, resolved));
    });
    return true;
  };

  Element.prototype.setAttribute = function (this: Element, name: string, value: string) {
    if (this instanceof HTMLIFrameElement && name.toLowerCase() === 'srcdoc') {
      wanted.delete(this);
      if (take(this, String(value))) return;
    }
    setAttribute.call(this, name, value);
  };
  Object.defineProperty(HTMLIFrameElement.prototype, 'srcdoc', {
    ...srcdocProperty,
    set(this: HTMLIFrameElement, value: string) {
      wanted.delete(this);
      if (!take(this, String(value))) srcdocProperty.set!.call(this, value);
    },
  });
}
