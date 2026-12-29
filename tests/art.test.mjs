import test from 'node:test';
import assert from 'node:assert/strict';
import {statSync} from 'node:fs';

// What a phone fetches on a first visit, up to the moment the whole run has arrived.
const FIRST_VISIT = ['forest-outpost-narrow', 'portrait-ash', 'companion-ash', 'companion-ember', 'companion-grove',
  'forest-ground', 'forest-props', 'mushroom', 'hound-motion', 'giant-motion', 'hero-ash-motion', 'ash-sovereign-motion'];

test('the pictures of a first visit stay within 2.2 MB', () => {
  const bytes = FIRST_VISIT.reduce((sum, name) => sum + statSync(new URL(`../public/art/${name}-v1.webp`, import.meta.url)).size, 0);
  assert.ok(bytes <= 2.2 * 1024 * 1024, `${Math.round(bytes / 1024)} KB. New art needs scripts/clean-alpha.py, or a smaller cut.`);
});
