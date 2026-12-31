// The two stylesheets are hand-written and dense; these pin the agreements
// they have with the pages and scripts that use them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const sheets = { 'src/ui/game.css': read('src/ui/game.css'), 'src/ui/site.css': read('src/ui/site.css') };
const code = ['index.html', 'play.html',
  ...readdirSync(new URL('../src', import.meta.url), { recursive: true })
    .filter((f) => f.endsWith('.js')).map((f) => `src/${f}`),
].map(read).join('\n');

// Selector text of every rule: the chunk before each '{', minus whatever
// declaration block or at-rule header precedes it.
const selectors = (css) => css.split('{').slice(0, -1)
  .map((chunk) => chunk.slice(chunk.lastIndexOf('}') + 1).trim())
  .filter((s) => s && !s.startsWith('@'));

test('both sheets import the font first and keep braces balanced', () => {
  for (const [name, css] of Object.entries(sheets)) {
    assert.ok(css.startsWith("@import '@fontsource-variable/overpass';"), name);
    assert.equal((css.match(/{/g) || []).length, (css.match(/}/g) || []).length, name);
    assert.equal((css.match(/\(/g) || []).length, (css.match(/\)/g) || []).length, name);
  }
});

test('every custom property used is defined in the same sheet', () => {
  for (const [name, css] of Object.entries(sheets)) {
    const defined = new Set([...css.matchAll(/--([\w-]+):/g)].map((m) => m[1]));
    for (const [, used] of css.matchAll(/var\(--([\w-]+)/g))
      assert.ok(defined.has(used), `${name}: var(--${used}) is never defined`);
  }
});

test('every id and class selector exists in the pages or scripts', () => {
  // MapLibre adds its own classes to the landing globe at runtime.
  const runtime = new Set(['maplibregl-map', 'maplibregl-ctrl-attrib']);
  for (const [name, css] of Object.entries(sheets))
    for (const sel of selectors(css)) {
      for (const [, id] of sel.matchAll(/#([\w-]+)/g))
        assert.ok(code.includes(`"${id}"`) || code.includes(`'${id}'`) || code.includes(`id="${id}"`),
          `${name}: #${id} matches nothing in the HTML or JS`);
      for (const [, cls] of sel.matchAll(/\.([A-Za-z][\w-]*)/g))
        if (!runtime.has(cls))
          assert.ok(new RegExp(`\\b${cls}\\b`).test(code),
            `${name}: .${cls} matches nothing in the HTML or JS`);
    }
});

test('hidden elements stay hidden and keyboard focus stays visible', () => {
  for (const [name, css] of Object.entries(sheets)) {
    assert.match(css, /\[hidden\]\{display:none!important\}/, name);
    assert.match(css, /:focus-visible\{outline:3px solid var\(--sodium\)/, name);
  }
});

test('reduced motion stills every animation and transition in the game sheet', () => {
  const css = sheets['src/ui/game.css'];
  const still = css.slice(css.indexOf('@media(prefers-reduced-motion:reduce)'));
  assert.ok(still.length > 0, 'no reduced-motion block');
  // Each selector that animates outside the block must be stilled inside it.
  for (const rule of css.slice(0, css.indexOf('@media(prefers-reduced-motion:reduce)')).matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const [, sel, body] = rule;
    if (/(^|;)(animation|transition):/.test(body) && !/(animation|transition):none/.test(body))
      for (const one of sel.split(',').map((s) => s.trim()).filter(Boolean))
        assert.ok(still.includes(one), `${one} animates but reduced motion does not still it`);
  }
});

test('the landing breakpoint agrees with site.js wide()', () => {
  const css = sheets['src/ui/site.css'].match(/@media\(max-width:(\d+)px\)/);
  const js = read('src/site.js').match(/matchMedia\('\(min-width:(\d+)px\)'\)/);
  assert.ok(css && js, 'breakpoint missing on one side');
  assert.equal(+js[1], +css[1] + 1);
});
