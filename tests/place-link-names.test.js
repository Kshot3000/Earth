import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const site = fs.readFileSync(new URL('../src/site.js', import.meta.url), 'utf8');

test('the Kenosha sign link says what it does', () => {
  // the sign is a link into the game, but its text is just "Kenosha";
  // read out of context (a links list, tabbing) nothing says activating
  // it starts the game there. The label keeps the visible name and
  // matches the "Start in Kenosha" blade beside the search.
  assert.match(site, /sign\.textContent = 'Kenosha'; sign\.setAttribute\('aria-label', 'Start in Kenosha'\);/);
});

test('the other-places links say what they do', () => {
  // same for the "Other places to try" list: bare city names as link
  // text, each one a start-the-game-there link. The label keeps the
  // visible name first-class for voice control ("click Milwaukee"
  // still matches a name containing "Milwaukee").
  assert.match(site, /a\.textContent = n; a\.setAttribute\('aria-label', `Start in \$\{n\}`\);/);
});

test('the visible place names stay as they are', () => {
  // only the accessible name changes; the sign and the list still show
  // the plain place name on the page
  assert.match(site, /sign\.textContent = 'Kenosha'/);
  assert.match(site, /a\.textContent = n;/);
});
