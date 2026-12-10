/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * A fronteira com o mundo de fora: relógio, HTTP, sessão, armazenamento do navegador e salvar
 * arquivo.
 */
export { Clock } from './clock';
export { FileSaver, type SaveFile } from './files';
export { HttpClient, type HttpMethod } from './http';
export { SessionApi } from './session.api';
export { readStored, writeStored } from './storage';
