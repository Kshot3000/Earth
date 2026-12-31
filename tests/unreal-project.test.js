// The Unreal project files must agree with each other. Earth.uproject,
// the two Target.cs files, the module Build.cs files and the Config ini
// files are edited by hand in different places, and a mismatch (a module
// renamed in one, an engine bump in another, a cook directory the asset
// maker no longer writes) only shows up on the Windows build PC. Pin the
// agreements here so CI catches the drift first.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const read = (p) => readFileSync(new URL(p, root), 'utf8');

const project = JSON.parse(read('unreal/Earth.uproject'));
const pkg = JSON.parse(read('package.json'));
const engineIni = read('unreal/Config/DefaultEngine.ini');
const gameIni = read('unreal/Config/DefaultGame.ini');
const makeAssets = read('unreal/Tools/make_assets.py');

const modules = project.Modules;
const moduleNames = modules.map((m) => m.Name);
const runtimeNames = modules.filter((m) => m.Type === 'Runtime').map((m) => m.Name);
const editorNames = modules.filter((m) => m.Type === 'Editor').map((m) => m.Name);

function targetFile(name) {
  const src = read(`unreal/Source/${name}.Target.cs`);
  const extra = [...src.matchAll(/ExtraModuleNames\.Add(?:Range)?\(([^)]*)\)/g)]
    .flatMap((m) => [...m[1].matchAll(/"([A-Za-z]+)"/g)].map((s) => s[1]));
  return { src, extra };
}

test('every module in the uproject has a matching Build.cs, and vice versa', () => {
  assert.equal(new Set(moduleNames).size, moduleNames.length, 'duplicate module');
  for (const m of modules) {
    assert.ok(['Runtime', 'Editor'].includes(m.Type), `${m.Name} type ${m.Type}`);
    assert.ok(
      ['Default', 'PostConfigInit', 'PreDefault', 'PostEngineInit'].includes(m.LoadingPhase),
      `${m.Name} loading phase ${m.LoadingPhase}`,
    );
    const buildCs = `unreal/Source/${m.Name}/${m.Name}.Build.cs`;
    assert.ok(existsSync(new URL(buildCs, root)), `${buildCs} missing`);
    assert.match(read(buildCs), new RegExp(`public class ${m.Name} : ModuleRules`));
  }
  const sourceDir = new URL('unreal/Source/', root);
  const onDisk = readdirSync(sourceDir, { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => e.name)
    .filter((name) => existsSync(new URL(`unreal/Source/${name}/${name}.Build.cs`, root)));
  assert.deepEqual(onDisk.sort(), [...moduleNames].sort());
});

test('the game target builds runtime modules only, the editor target all of them', () => {
  const game = targetFile('Earth');
  assert.match(game.src, /public class EarthTarget : TargetRules/);
  assert.match(game.src, /Type = TargetType\.Game;/);
  assert.deepEqual(game.extra.sort(), [...runtimeNames].sort());

  const editor = targetFile('EarthEditor');
  assert.match(editor.src, /public class EarthEditorTarget : TargetRules/);
  assert.match(editor.src, /Type = TargetType\.Editor;/);
  assert.deepEqual(editor.extra.sort(), [...moduleNames].sort());
  assert.ok(editorNames.length > 0, 'no editor module declared');
});

test('engine association and include order version move together', () => {
  const expected = `Unreal${project.EngineAssociation.replace('.', '_')}`;
  for (const name of ['Earth', 'EarthEditor']) {
    assert.match(
      targetFile(name).src,
      new RegExp(`IncludeOrderVersion = EngineIncludeOrderVersion\\.${expected};`),
      `${name} target include order`,
    );
  }
});

test('enabled plugins are unique and editor plugins stay editor-only', () => {
  const names = project.Plugins.map((p) => p.Name);
  assert.equal(new Set(names).size, names.length, 'duplicate plugin');
  for (const p of project.Plugins) {
    assert.equal(typeof p.Enabled, 'boolean', `${p.Name} Enabled`);
    if (p.Enabled && p.TargetAllowList) {
      assert.deepEqual(p.TargetAllowList, ['Editor'], `${p.Name} allow list`);
    }
  }
});

test('the default game mode names a real class in a runtime module', () => {
  const mode = engineIni.match(/GlobalDefaultGameMode=\/Script\/([A-Za-z]+)\.([A-Za-z]+)/);
  assert.ok(mode, 'GlobalDefaultGameMode missing');
  const [, moduleName, className] = mode;
  assert.ok(runtimeNames.includes(moduleName), `${moduleName} is not a runtime module`);
  const header = read(`unreal/Source/${moduleName}/${className}.h`);
  assert.match(header, new RegExp(`class ${moduleName.toUpperCase()}_API A${className} :`));
  // No map file ships in git: both maps are the empty engine map.
  const gameMap = engineIni.match(/GameDefaultMap=(\S+)/)[1];
  const editorMap = engineIni.match(/EditorStartupMap=(\S+)/)[1];
  assert.equal(editorMap, gameMap);
  assert.ok(gameIni.includes(`+MapsToCook=(FilePath="${gameMap}")`), 'default map not cooked');
});

test('cook directories cover every /Game destination the asset maker writes', () => {
  const cooked = [...gameIni.matchAll(/\+DirectoriesToAlwaysCook=\(Path="\/Game\/([A-Za-z]+)"\)/g)]
    .map((m) => m[1]);
  const written = [...new Set(
    [...makeAssets.matchAll(/\/Game\/([A-Za-z]+)/g)].map((m) => m[1]),
  )];
  assert.deepEqual(cooked.sort(), written.sort());
});

test('project version matches the package version', () => {
  assert.equal(gameIni.match(/ProjectVersion=(\S+)/)[1], pkg.version);
});
