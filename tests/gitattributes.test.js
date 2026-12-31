import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const rules = fs.readFileSync(path.join(root, '.gitattributes'), 'utf8')
  .split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#'))
  .map((l) => { const [pattern, ...attrs] = l.split(/\s+/); return { pattern, attrs }; });
const ruleFor = (ext) => rules.find((r) => r.pattern === `*.${ext}`);

test('shell scripts are pinned to LF, wherever they are checked out', () => {
  // tools/models/make.sh runs under bash on Windows; a core.autocrlf
  // checkout would CRLF it and break every line. unreal/ pins its own
  // tree in unreal/.gitattributes; this covers the rest of the repo.
  const sh = ruleFor('sh');
  assert.ok(sh, 'no *.sh rule in .gitattributes');
  assert.ok(sh.attrs.includes('text') && sh.attrs.includes('eol=lf'), `*.sh attrs: ${sh.attrs}`);
});

test('every binary file type in the repo is marked binary', () => {
  const text = new Set(['js', 'mjs', 'py', 'json', 'md', 'html', 'css', 'yml', 'yaml',
    'svg', 'ush', 'ini', 'uproject', 'cpp', 'h', 'cs', 'sh', 'gitignore', 'gitattributes', '']);
  const skip = new Set(['.git', 'node_modules', 'dist', 'build']);
  const found = new Set();
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (skip.has(e.name)) continue;
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else found.add(path.extname(e.name).slice(1).toLowerCase());
    }
  };
  walk(root);
  for (const ext of found) {
    if (text.has(ext)) continue;
    const rule = ruleFor(ext);
    assert.ok(rule?.attrs.includes('binary'), `.${ext} files are in the repo but not marked binary`);
  }
  // the types the game actually ships today
  for (const ext of ['glb', 'jpg', 'webp', 'mp3']) assert.ok(found.has(ext), `expected .${ext} in repo`);
});
