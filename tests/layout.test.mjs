import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

test('the rules never reach for the screen, the sound or the controls', () => {
  const rules = new URL('../src/rules/', import.meta.url);
  const outside = readdirSync(rules).flatMap(name =>
    [...readFileSync(new URL(name, rules), 'utf8').matchAll(/(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g)]
      .map(match => match[1]).filter(path => !/^\.\/[\w-]+\.js$/.test(path)).map(path => `${name} -> ${path}`));
  assert.deepEqual(outside, []);
});
