// Entry-point contract: vite.config.js, the two HTML pages and package.json
// must agree, or the site builds to a blank page. Nothing here imports vite
// (the config is read as text), so the tests also run without node_modules.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const read = (p) => readFileSync(new URL(p, root), 'utf8');
const has = (p) => existsSync(new URL(p, root));
const config = read('vite.config.js');
const pages = { index: read('index.html'), play: read('play.html') };

test('vite builds both pages, relative base, es2022 target', () => {
  // base './' keeps the built site working under any sub-path, not just '/'.
  assert.match(config, /base:\s*'\.\/'/);
  assert.match(config, /target:\s*'es2022'/);
  for (const page of Object.keys(pages))
    assert.match(config, new RegExp(`${page}:\\s*resolve\\(import\\.meta\\.dirname,\\s*'${page}\\.html'\\)`));
});

test('worker format is es, matching the module workers in src', () => {
  assert.match(config, /worker:\s*\{\s*format:\s*'es'\s*\}/);
  const world = read('src/world.js');
  assert.match(world, /new Worker\(new URL\('\.\/worker\/index\.js', import\.meta\.url\), \{ type: 'module' \}\)/);
  assert.ok(has('src/worker/index.js'));
});

test('every local src/href in both pages resolves to a real file', () => {
  for (const [name, html] of Object.entries(pages)) {
    const refs = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => m[1]);
    assert.ok(refs.length > 0, `${name}.html has no refs`);
    for (const ref of refs) {
      if (/^(https?:|#|mailto:)/.test(ref) || ref === '' || ref === './' || ref === 'play.html') continue;
      const path = ref.replace(/^\//, '').split(/[?#]/)[0];
      // Vite serves public/ at the root; everything else is a source path.
      assert.ok(has(path) || has(`public/${path}`), `${name}.html references missing ${ref}`);
    }
  }
});

test('each page loads exactly one module script and one stylesheet', () => {
  for (const [name, html] of Object.entries(pages)) {
    assert.equal([...html.matchAll(/<script type="module" src="\/src\/[a-z]+\.js"><\/script>/g)].length, 1, name);
    assert.equal([...html.matchAll(/<link rel="stylesheet" href="\/src\/ui\/[a-z]+\.css">/g)].length, 1, name);
  }
  assert.match(pages.index, /src="\/src\/site\.js"/);
  assert.match(pages.play, /src="\/src\/main\.js"/);
});

test('no duplicate ids in either page', () => {
  for (const [name, html] of Object.entries(pages)) {
    const ids = [...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
    assert.equal(new Set(ids).size, ids.length, `${name}.html duplicate id`);
  }
});

test('landing page carries the share-card meta the live site serves', () => {
  assert.match(pages.index, /property="og:image" content="https:\/\/earth\.kshot\.tech\/og-card\.jpg"/);
  assert.ok(has('public/og-card.jpg'));
  assert.match(pages.index, /name="twitter:card" content="summary_large_image"/);
});

test('package.json scripts drive vite and the test glob covers this file', () => {
  const pkg = JSON.parse(read('package.json'));
  assert.equal(pkg.scripts.build, 'vite build');
  assert.equal(pkg.scripts.dev, 'vite');
  assert.match(pkg.scripts.test, /node --test tests\/\*\.test\.js/);
  assert.equal(pkg.type, 'module');
  assert.ok(pkg.devDependencies.vite, 'vite must stay a devDependency');
});
