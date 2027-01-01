import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// The menu's "Go to the airport" ride used to name every destination
// "Kenosha Regional Airport", even from Racine or Milwaukee, whose baked
// data carries their own runways. Outside the baked cities it also did
// nothing at all, but only after ride() had already put the player out
// of their car. main.js cannot be imported headless without three, so
// these pin the ride() source the way the page tests pin the HTML.

const main = fs.readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
const ride = main.slice(main.indexOf('ride(kind)'), main.indexOf('setWaypoint(w)'));
const cities = JSON.parse(fs.readFileSync(new URL('../public/data/index.json', import.meta.url), 'utf8')).cities;

test('the airport is named after the city the player is in', () => {
  assert.ok(!main.includes('Kenosha Regional Airport'), 'no hard-coded airport name');
  assert.match(ride, /c\.name\.split\(','\)\[0\]/, 'name comes from the city found');
  const names = cities.filter((c) => c.runways?.length).map((c) => `${c.name.split(',')[0]} airport`);
  assert.deepEqual(names, ['Kenosha airport', 'Racine airport', 'Milwaukee airport']);
});

test('no airport nearby is said out loud, before leaving the vehicle', () => {
  const airport = ride.indexOf("kind === 'airport'");
  assert.ok(airport >= 0 && airport < ride.indexOf('this.getOut()'), 'airport is checked before getting out');
  assert.match(ride, /else this\.ui\.note\('[^']*airport[^']*'/, 'the player is told when there is none');
});
