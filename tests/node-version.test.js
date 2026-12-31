// The Node floor is stated in four places that must not drift apart:
// package.json engines, .nvmrc, the CI workflow, and the README.
// Floor reasoning: vite 8 wants ^20.19.0 || >=22.12.0, a maplibre
// transitive (@mapbox/jsonlint-lines-primitives) wants >=22, and
// vite.config.js uses import.meta.dirname. Intersection: >=22.12.0.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const read = (p) => readFileSync(new URL(p, root), 'utf8');

test('package.json declares the Node floor', () => {
  const pkg = JSON.parse(read('package.json'));
  assert.equal(pkg.engines?.node, '>=22.12.0');
});

test('.nvmrc pins the same major as the engines floor', () => {
  const floor = JSON.parse(read('package.json')).engines.node;
  const major = floor.match(/>=\s*(\d+)\./)[1];
  assert.equal(read('.nvmrc').trim(), major);
});

test('CI runs the pinned Node major', () => {
  const workflow = read('.github/workflows/pages.yml');
  const ci = workflow.match(/node-version:\s*'?(\d+)'?/)[1];
  assert.equal(ci, read('.nvmrc').trim());
});

test('README tells developers the Node version before npm install', () => {
  const readme = read('README.md');
  const note = readme.indexOf('Node 22.12 or newer');
  const install = readme.indexOf('npm install');
  assert.ok(note !== -1 && install !== -1 && note < install);
});
