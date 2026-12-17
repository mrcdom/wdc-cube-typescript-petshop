/// <reference types="vite/client" />

/**
 * PGlite's files and the ready database (vite-browser-files.ts): served, their addresses relative to the service
 * worker's scope; in the disk build, each one gzip-compressed in base64.
 */
declare module 'virtual:petshop-browser-files' {
  export const BROWSER_FILES: {
    readonly image: string;
    readonly pgliteWasm: string;
    readonly initdbWasm: string;
    readonly fsBundle: string;
    readonly trigram: string;
  };
}
