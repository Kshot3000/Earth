import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const game = fs.readFileSync(new URL('../src/ui/game.css', import.meta.url), 'utf8');
const site = fs.readFileSync(new URL('../src/ui/site.css', import.meta.url), 'utf8');
// the declarations inside each stylesheet's forced-colours block
const block = (css) => css.match(/@media\(forced-colors:active\)\{([\s\S]*)\}\s*$/)?.[1] ?? '';

test('play-page controls and panels keep a boundary in forced colours', () => {
  // buttons, selects and the HUD panels are borderless translucent
  // fills; forced colours override the fill, so without a border the
  // control boundary disappears entirely
  const fc = block(game);
  assert.match(fc, /button,select,\.btn\{border:1px solid ButtonText\}/);
  assert.match(fc, /#job,#notes div,#prompt,#talk,#menu[^{]*\{border:1px solid CanvasText\}/);
});

test('the progress bar, quest marker and focus ring survive forced colours', () => {
  // the sodium fill and outline are forced away; Highlight is a
  // system colour, so it is kept as specified
  const fc = block(game);
  assert.match(fc, /\.bar i\{background:Highlight\}/);
  assert.match(fc, /#marker::after\{background:Highlight\}/);
  assert.match(fc, /:focus-visible\{outline-color:Highlight\}/);
});

test('landing search, results and calls to action keep boundaries too', () => {
  const fc = block(site);
  assert.match(fc, /\.field\{border:1px solid ButtonText\}/);
  assert.match(fc, /#hits\{border:1px solid CanvasText\}/);
  assert.match(fc, /\.btn,\.blade\{border:1px solid ButtonText/);
  assert.match(fc, /#chosen\{border:1px solid CanvasText\}/);
  assert.match(fc, /:focus-visible\{outline-color:Highlight\}/);
});
