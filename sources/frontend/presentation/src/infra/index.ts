/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The border with the outside world: clock, HTTP (the connection to the API and the actions' session), browser
 * storage and saving files.
 */
export { Clock } from './clock';
export { FileSaver, type SaveFile } from './files';
export { apiSession, apiUrl, HttpClient } from './http';
export { readStored, writeStored } from './storage';
