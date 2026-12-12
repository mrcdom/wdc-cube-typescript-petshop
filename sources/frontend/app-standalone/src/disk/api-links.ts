/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The links to the API, in the disk build: a click on an `<a href="./api/files/...">` (a signed attachment address)
 * would open a missing file on the disk. A listener on the document takes the click, asks the in-page API for the
 * file and hands it over as a download, with the name the API gives (`Content-Disposition`) or the link's text.
 */
import type { PageApi } from './page-api';

/** The file name of a `Content-Disposition`. */
function fileNameOf(disposition: string | null): string | undefined {
  const match = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(disposition ?? '');
  return match ? decodeURIComponent(match[1]!) : undefined;
}

/** Saves a downloaded file. */
function save(name: string, content: Blob): void {
  const url = URL.createObjectURL(content);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function download(api: PageApi, address: string, text: string): Promise<void> {
  const response = await api.fetch(address);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  // the link's text without the leading icon (`📎 Attachment 1`)
  const fallback =
    text.replace(/^[^\p{L}\p{N}]+/u, '').trim() ||
    address
      .replace(/[?#].*$/, '')
      .split('/')
      .pop() ||
    'file';
  save(fileNameOf(response.headers.get('Content-Disposition')) ?? fallback, await response.blob());
}

/** Starts the bridge for the whole document. */
export function bridgeApiLinks(api: PageApi): void {
  const take = (event: MouseEvent) => {
    if (event.defaultPrevented || (event.type === 'auxclick' && event.button !== 1)) return;
    const link = (event.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
    const address = link?.getAttribute('href');
    if (!link || !address || !api.owns(address)) return;
    event.preventDefault();
    download(api, address, link.textContent ?? '').catch((caught: unknown) => console.error('[pet shop] download failed', caught));
  };
  document.addEventListener('click', take);
  document.addEventListener('auxclick', take);
}
