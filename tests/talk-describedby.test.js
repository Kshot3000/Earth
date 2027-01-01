import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const play = fs.readFileSync(new URL('../play.html', import.meta.url), 'utf8');

test('the talk dialog is described by what the person says', () => {
  // the dialog is named by the speaker, but without aria-describedby
  // assistive tech announces who is talking and not what they said
  assert.match(play, /<div id="talk"[^>]*aria-describedby="talkText"/);
});

test('the talk dialog keeps its name and text ids', () => {
  assert.match(play, /<div id="talk"[^>]*role="dialog"[^>]*aria-labelledby="talkName"/);
  assert.match(play, /<h2 id="talkName"><\/h2><p id="talkText"><\/p>/);
});

test('the talk options container is untouched', () => {
  assert.match(play, /<div id="talkOpts"><\/div>/);
});
