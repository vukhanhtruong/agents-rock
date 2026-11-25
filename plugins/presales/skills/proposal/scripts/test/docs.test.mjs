import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PINS } from '../build/tool.mjs';

// build.md is the install recipe a person follows, so the versions it lists are
// the contract render.mjs checks against PINS.
test('build.md installs exactly the pinned versions', () => {
  const doc = readFileSync(new URL('../../references/build.md', import.meta.url), 'utf8');
  const install = /npm install --save-exact ([^\n]+)/.exec(doc)?.[1].trim().split(/\s+/);
  const listed = Object.fromEntries(install.map((spec) => [spec.slice(0, spec.lastIndexOf('@')), spec.slice(spec.lastIndexOf('@') + 1)]));
  assert.deepEqual(listed, PINS);
});
