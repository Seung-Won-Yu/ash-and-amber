import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const folder = new URL('../src/screens/', import.meta.url);
const sheets = readdirSync(folder).filter(name => name.endsWith('.css')).map(name => [name, readFileSync(new URL(name, folder), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')]);

// One ladder for every screen. A thirteenth size is a question, not a detail:
// pick the step that already means what the new text means.
const TYPE = [11, 12, 13, 14, 15, 17, 20, 24, 28, 34, 44, 52];

test('every screen sets its text on the same twelve sizes', () => {
  const strays = sheets.flatMap(([name, css]) => [...css.matchAll(/(?:^|[;{\s])font(?:-size)?:\s*([^;}]+)/g)]
    .flatMap(([, value]) => [...value.matchAll(/(?<![\d.])(\d+(?:\.\d+)?)px/g)].map(([, px]) => Number(px)))
    .filter(px => px && !TYPE.includes(px)).map(px => `${name}: ${px}px`));
  assert.deepEqual(strays, []);
});
