/*
 * Todo nome de parâmetro e de atributo é único no aplicativo, porque um flip passa a MESMA
 * intenção por todos os `applyParameters` do caminho: dois donos de um nome se sobrescrevem em
 * silêncio (regra 9). Cada `*.key.ts` declara os nomes em tabelas locais (`P`, `A`), todos com o
 * PREFIXO de duas letras do arquivo. Este teste tira a regra da memória de quem escreve.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const MODULES = fileURLToPath(new URL('../../presentation/src/modules', import.meta.url));

type KeysFile = { path: string; prefix?: string; codes: string[]; malformed: string[]; loose: string[] };

function findKeysFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return findKeysFiles(path);
    return entry.name.endsWith('.key.ts') ? [path] : [];
  });
}

function parse(path: string): KeysFile {
  const source = readFileSync(path, 'utf8');
  const prefix = /const PREFIX = '([^']*)'/.exec(source)?.[1];
  const codes: string[] = [];
  const malformed: string[] = [];
  for (const table of source.matchAll(/const [PA] = \{([\s\S]*?)\} as const/g)) {
    for (const raw of table[1]!.split('\n')) {
      const line = raw.trim().replace(/,$/, '');
      if (!line || line.startsWith('//') || line.startsWith('*') || line.startsWith('/*')) continue;
      const entry = /^\w+:\s*`\$\{PREFIX\}([a-z])`$/.exec(line);
      if (entry) codes.push(entry[1]!);
      else malformed.push(line);
    }
  }
  // todo nome entregue à intenção vem de uma das tabelas
  const loose: string[] = [];
  const access = /(?:getParameter\w*|setParameter|getScopeSlot|setScopeSlot|attributes\.(?:get|set|has|delete))\(\s*([^,)]+)/g;
  for (const call of source.matchAll(access)) {
    const name = call[1]!.trim();
    if (!/^[PA]\.\w+$/.test(name)) loose.push(name);
  }
  return { path: relative(MODULES, path), ...(prefix !== undefined && { prefix }), codes, malformed, loose };
}

const files = findKeysFiles(MODULES).map(parse);

describe('nomes das keys', () => {
  it('acha os arquivos de keys (um por place)', () => {
    expect(files.length).toBe(46);
  });

  it.each(files)('$path: todo nome vem das tabelas do próprio arquivo', (file) => {
    expect(file.loose, 'nomes escritos fora das tabelas P/A').toEqual([]);
    expect(file.malformed, 'entradas fora da forma `${PREFIX}x`').toEqual([]);
    if (file.codes.length > 0) expect(file.prefix, 'quem declara nomes precisa de PREFIX').toMatch(/^[a-z]{2}$/);
    expect(file.codes.length, 'código local repetido').toBe(new Set(file.codes).size);
  });

  it('dá a cada arquivo de keys um prefixo só dele', () => {
    const owners = new Map<string, string[]>();
    for (const file of files) if (file.prefix) owners.set(file.prefix, [...(owners.get(file.prefix) ?? []), file.path]);
    const shared = [...owners].filter(([, paths]) => paths.length > 1);
    expect(shared, 'prefixos usados por mais de um arquivo').toEqual([]);
  });
});
