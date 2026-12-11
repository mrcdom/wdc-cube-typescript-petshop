/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Salvar arquivo: o conteúdo é montado pela apresentação (testável sem navegador); salvar é da
 * plataforma, instalado pelo renderer na partida (regra 14).
 */

/** Função que entrega o arquivo ao usuário. */
export type SaveFile = (name: string, content: Blob) => void;

/** Serviço "salvar arquivo". */
export class FileSaver {
  /** A instância usada pelos presenters. */
  static readonly INSTANCE = new FileSaver();

  #save: SaveFile | undefined;

  /** Instala a função da plataforma (o renderer, na partida; o teste, um dublê). */
  install(save: SaveFile): void {
    this.#save = save;
  }

  /** Entrega o arquivo. Sem função instalada, falha. */
  save(name: string, content: Blob): void {
    if (!this.#save) throw new Error('Nenhum serviço de salvar arquivo instalado.');
    this.#save(name, content);
  }
}
