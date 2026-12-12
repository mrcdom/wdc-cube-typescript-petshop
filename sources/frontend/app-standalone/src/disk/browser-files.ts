/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * PGlite's files and the ready database, in the disk build: they travel inside the script, gzip-compressed in base64
 * (`virtual:petshop-browser-files`, see vite-browser-files.ts), since `fetch` does not read files from `file://`. Here
 * they become what PGlite takes: compiled WebAssembly modules and blobs.
 */
import type { PgliteArtifacts } from 'petshop-backend-worker/in-page-api';
import { BROWSER_FILES } from 'virtual:petshop-browser-files';

function decoded(base64: string): Uint8Array<ArrayBuffer> {
  const text = atob(base64);
  const bytes = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i);
  return bytes;
}

/** The file's content, uncompressed. */
function gunzipped(base64: string): Promise<ArrayBuffer> {
  const stream = new Blob([decoded(base64)]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(stream).arrayBuffer();
}

/** PGlite's WebAssembly modules and file system bundle. */
export async function pgliteArtifacts(): Promise<PgliteArtifacts> {
  const [pglite, initdb, fsBundle] = await Promise.all([
    gunzipped(BROWSER_FILES.pgliteWasm),
    gunzipped(BROWSER_FILES.initdbWasm),
    gunzipped(BROWSER_FILES.fsBundle),
  ]);
  const [pgliteWasmModule, initdbWasmModule] = await Promise.all([WebAssembly.compile(pglite), WebAssembly.compile(initdb)]);
  return { pgliteWasmModule, initdbWasmModule, fsBundle: new Blob([fsBundle]) };
}

/** The ready database (`dumpDataDir`, gzip: PGlite takes it as it is). */
export async function databaseImage(): Promise<Blob> {
  return new Blob([decoded(BROWSER_FILES.image)]);
}
