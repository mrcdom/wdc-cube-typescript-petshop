/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Saving a file: the content is built by the presentation (testable without a browser); saving belongs to the
 * platform, installed by the renderer at startup (rule 14).
 */

/** Function that hands the file to the user. */
export type SaveFile = (name: string, content: Blob) => void;

/** "Save file" service. */
export class FileSaver {
  /** The instance used by the presenters. */
  static readonly INSTANCE = new FileSaver();

  #save: SaveFile | undefined;

  /** Installs the platform function (the renderer, at startup; the test, a test double). */
  install(save: SaveFile): void {
    this.#save = save;
  }

  /** Hands over the file. With no function installed, fails. */
  save(name: string, content: Blob): void {
    if (!this.#save) throw new Error('No save-file service installed.');
    this.#save(name, content);
  }
}
