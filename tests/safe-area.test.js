import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const css = fs.readFileSync(new URL('../src/ui/game.css', import.meta.url), 'utf8');
const play = fs.readFileSync(new URL('../play.html', import.meta.url), 'utf8');
// last rule for a selector wins, so read the final occurrence
const rule = (sel) => {
  const all = [...css.matchAll(new RegExp('(?:^|\\n)' + sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\{([^}]*)\\}', 'g'))];
  return all.at(-1)?.[1] ?? '';
};

test('the play page opts into the full screen, notch included', () => {
  // without viewport-fit=cover the safe-area insets are always zero
  assert.match(play, /viewport-fit=cover/);
});

test('edge-anchored HUD pieces clear the safe area', () => {
  // absolute offsets are measured from the padding box edge, so the
  // #hud padding does not protect these children in landscape
  assert.match(rule('#job'), /left:max\(1\.2rem,env\(safe-area-inset-left\)\)/);
  assert.match(rule('#mini'), /left:max\(1\.2rem,env\(safe-area-inset-left\)\)/);
  assert.match(rule('#mini'), /bottom:max\(1\.2rem,env\(safe-area-inset-bottom\)\)/);
  assert.match(rule('#good'), /left:calc\(max\(1\.2rem,env\(safe-area-inset-left\)\)/);
  assert.match(rule('#good'), /bottom:max\(1\.2rem,env\(safe-area-inset-bottom\)\)/);
  assert.match(rule('#dash'), /right:max\(1\.4rem,env\(safe-area-inset-right\)\)/);
  assert.match(rule('#dash'), /bottom:max\(1\.1rem,env\(safe-area-inset-bottom\)\)/);
});

test('touch controls clear the safe area too', () => {
  assert.match(rule('#touch button'), /right:max\(1\.2rem,env\(safe-area-inset-right\)\)/);
  assert.match(rule('#stick'), /left:max\(1\.4rem,env\(safe-area-inset-left\)\)/);
  assert.match(rule('#stick'), /bottom:max\(1\.6rem,env\(safe-area-inset-bottom\)\)/);
  // the .touch layout moves these, so it needs its own safe offsets
  assert.match(rule('.touch #good'), /left:max\(1\.2rem,env\(safe-area-inset-left\)\)/);
  assert.match(rule('.touch #dash'), /right:calc\(max\(1\.2rem,env\(safe-area-inset-right\)\) \+ 6\.2rem\)/);
  assert.match(rule('.touch #dash'), /bottom:max\(1\.2rem,env\(safe-area-inset-bottom\)\)/);
});

test('centred panels stay inside the safe area sideways', () => {
  for (const sel of ['#talk', '#menu']) {
    assert.match(rule(sel), /max-width:calc\(100dvw - env\(safe-area-inset-left\) - env\(safe-area-inset-right\) - 1rem\)/, sel);
  }
  assert.match(rule('#load'), /padding-left:max\(clamp\(1\.5rem,6vw,5rem\),env\(safe-area-inset-left\)\)/);
  assert.match(rule('#load'), /padding-bottom:max\(clamp\(1\.5rem,6vw,5rem\),env\(safe-area-inset-bottom\)\)/);
});
