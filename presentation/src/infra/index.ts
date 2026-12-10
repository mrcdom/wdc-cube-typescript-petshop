/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * A fronteira com o mundo de fora: relógio, HTTP (a conexão com a API e a sessão das ações), armazenamento do
 * navegador e salvar arquivo.
 */
export { Clock } from './clock';
export { FileSaver, type SaveFile } from './files';
export { apiSession, apiUrl, HttpClient, type HttpMethod } from './http';
export { readStored, writeStored } from './storage';
