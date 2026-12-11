/*
 * Every parameter and attribute name is unique in the application, because a flip passes the SAME
 * intent through every `applyParameters` along the path: two owners of a name overwrite each other
 * silently (rule 9). Each `*.key.ts` declares the names in local tables (`P`, `A`), all with the
 * file's two-letter PREFIX. This test takes the rule off the writer's memory.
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
  // every name handed to the intent comes from one of the tables
  const loose: string[] = [];
  const access = /(?:getParameter\w*|setParameter|getScopeSlot|setScopeSlot|attributes\.(?:get|set|has|delete))\(\s*([^,)]+)/g;
  for (const call of source.matchAll(access)) {
    const name = call[1]!.trim();
    if (!/^[PA]\.\w+$/.test(name)) loose.push(name);
  }
  return { path: relative(MODULES, path), ...(prefix !== undefined && { prefix }), codes, malformed, loose };
}

const files = findKeysFiles(MODULES).map(parse);

describe('key names', () => {
  it('finds the keys files (one per place)', () => {
    expect(files.length).toBe(46);
  });

  it.each(files)('$path: every name comes from the file\'s own tables', (file) => {
    expect(file.loose, 'names written outside the P/A tables').toEqual([]);
    expect(file.malformed, 'entries outside the `${PREFIX}x` shape').toEqual([]);
    if (file.codes.length > 0) expect(file.prefix, 'whoever declares names needs a PREFIX').toMatch(/^[a-z]{2}$/);
    expect(file.codes.length, 'repeated local code').toBe(new Set(file.codes).size);
  });

  it('gives each keys file a prefix of its own', () => {
    const owners = new Map<string, string[]>();
    for (const file of files) if (file.prefix) owners.set(file.prefix, [...(owners.get(file.prefix) ?? []), file.path]);
    const shared = [...owners].filter(([, paths]) => paths.length > 1);
    expect(shared, 'prefixes used by more than one file').toEqual([]);
  });
});
