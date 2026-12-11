/*
 * The sort key of a text (`sortKey`, what SQL stores in `name_sort` and memory computes): two keys compare by code
 * point as their texts compare in the Portuguese collation the lists sort by (`Intl.Collator('pt-BR', { sensitivity:
 * 'base', numeric: true })`), equal keys for texts the collation finds equal. Checked on hand-picked pairs and on
 * random texts over letters with and without accents, digits (leading zeros), spaces, punctuation and symbols.
 */
import { describe, expect, it } from 'vitest';
import { sortKey } from 'petshop-backend-domain/util/text';

const collator = new Intl.Collator('pt-BR', { sensitivity: 'base', numeric: true });
const byKey = (a: string, b: string) => {
  const x = sortKey(a);
  const y = sortKey(b);
  return x < y ? -1 : x > y ? 1 : 0;
};

describe('sortKey', () => {
  it('orders as the collation: case and accents ignored, numbers by value, punctuation first', () => {
    const pairs: [string, string][] = [
      ['Ração', 'racao'],
      ['ÁGUA', 'agua'],
      ['PC-00001', 'PC-1'],
      ['x 2', 'x10'],
      ['9 kg', '10 kg'],
      ['a b', 'ab'],
      ['a-b', 'a b'],
      ['nº 3', 'no 3'],
      ['ß', 'ss'],
      ['Æon', 'aeon'],
      ['…', '...'],
      ['a', 'á'],
      ['Zebra', 'árvore'],
      ['', 'a'],
      ['7891234567895', '7891234567802'],
    ];
    for (const [a, b] of pairs) expect(Math.sign(byKey(a, b)), `${a} | ${b}`).toBe(Math.sign(collator.compare(a, b)));
  });

  it('on random texts', () => {
    const alphabet = [...'\t\n  _-–—,;:!?.…·\'‘’"«»()[]{}§¶@*/\\&#%`^°©®+±÷×<=>¬|~¢$£¥€', ...'0123456789000ABCabcxyzªºÁÔàáâãçéêíóôõúÇÑñøØßæÆœŒłŁđĐðĳſﬁ™', 'á'];
    let seed = 42;
    const random = () => (seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648) / 2_147_483_648;
    const text = () => Array.from({ length: 1 + Math.floor(random() * 8) }, () => alphabet[Math.floor(random() * alphabet.length)]).join('');
    const wrong: string[] = [];
    for (let i = 0; i < 50_000; i++) {
      const a = text();
      const b = text();
      if (Math.sign(byKey(a, b)) !== Math.sign(collator.compare(a, b))) wrong.push(`${JSON.stringify(a)} | ${JSON.stringify(b)}`);
    }
    expect(wrong.slice(0, 5)).toEqual([]);
  });
});
