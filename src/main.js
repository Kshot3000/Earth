import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { loadTextures } from './render/textures.js';
import { ScenePass } from './render/post.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { sunPosition, moonPosition, lonLatToTile } from './geo.js';
import { World } from './world.js';
import { U } from './render/shared.js';
import { lit, setModelReach } from './render/materials.js';
import { Sky } from './render/sky.js';
import { Trees, Grass } from './render/trees.js';
import { Precipitation } from './render/rain.js';
import { loadModels, vehicleObject, Fleet, setHeadlights, COLORS, TRAFFIC } from './sim/models.js';
import { Crowd } from './sim/people.js';
import { Network, Traffic, Pedestrians, parkedType, signalState } from './sim/traffic.js';
import { AirTraffic } from './sim/air.js';
import { Furniture } from './render/furniture.js';
import { Fixed } from './render/fixed.js';
import { addSigns } from './render/signs.js';
import { Player } from './sim/player.js';
import { Quests } from './sim/quests.js';
import { fetchWeather, fallbackWeather, toScene, PRESETS } from './weather.js';
import { Audio } from './audio.js';
import { createInput } from './ui/input.js';
import { Hud } from './ui/hud.js';

const $ = (id) => document.getElementById(id), params = new URLSearchParams(location.search), base = document.baseURI;
const step = (t, p) => { $('loadStep').textContent = t; $('loadBar').style.width = `${p}%`; };
const TIPS = ['Earth cars are shared. Walk up to any parked car and press E.', 'People on the street will talk to you. Some of them need a hand.', 'The weather and the light outside are what this place has right now.', 'Careful driving earns more Goodwill than fast driving.', 'Beaches collect litter. Picking it up helps.'];

class Game {
  async start() {
    $('loadTip').textContent = TIPS[(Math.random() * TIPS.length) | 0]; const { cities } = await (await fetch(new URL('data/index.json', base))).json(); this.cities = cities;
    const home = cities[0]; let lon = parseFloat(params.get('lon')), lat = parseFloat(params.get('lat')); if (!Number.isFinite(lon) || !Number.isFinite(lat)) [lon, lat] = home.spawn; lon = ((lon + 540) % 360) - 180; lat = Math.max(-84, Math.min(84, lat)); this.spawn = [lon, lat];
    const [tx, ty] = lonLatToTile(lon, lat).map(Math.floor), city = cities.find((c) => tx >= c.tiles[0] && ty >= c.tiles[1] && tx <= c.tiles[2] && ty <= c.tiles[3]); this.placeName = params.get('name') || city?.name || `${Math.abs(lat).toFixed(3)}° ${lat < 0 ? 'S' : 'N'}, ${Math.abs(lon).toFixed(3)}° ${lon < 0 ? 'W' : 'E'}`; $('loadPlace').textContent = this.placeName; document.title = `Earth: ${this.placeName}`;
    let store = {}; try { store = JSON.parse(localStorage.getItem('earth-settings') || '{}'); } catch { /* a corrupt save must not brick the load */ } if (!store || typeof store !== 'object' || Array.isArray(store)) store = {}; const coarse = matchMedia('(pointer:coarse)').matches, qParam = params.has('q') ? +params.get('q') : NaN; this.quality = [0, 1, 2].includes(qParam) ? qParam : [0, 1, 2].includes(store.q) ? store.q : coarse ? 0 : 1; this.metric = typeof store.metric === 'boolean' ? store.metric : !/^en-(US|GB)|^my/.test(navigator.language); this.settings = store; const wxParam = params.get('weather'), timeParam = params.get('time'); this.wxMode = wxParam === 'live' || Object.hasOwn(PRESETS, wxParam ?? '') ? wxParam : 'live'; this.timeMode = timeParam === 'live' || ['7', '12', '16', '19', '23'].includes(timeParam) ? timeParam : 'live';
    step('Checking the weather', 8); const wxp = fetchWeather(lon, lat).catch((e) => { console.warn(e); return fallbackWeather(lon); });
    this.setupRenderer(); setModelReach([100, 140, 170][this.quality]); step('Getting the vehicles ready', 18); const texp = this.quality ? loadTextures(base, this.quality > 1 ? 1024 : 512, this.quality > 1 ? 12 : 6).catch((e) => { console.warn('textures', e); return null; }) : null; this.models = await loadModels(base); const bark = await texp; this.live = this.weather = await wxp; this.applyWeather();
    const scene = this.scene, w = (this.world = new World(this.renderer, scene, cities, this.quality)); this.net = new Network(); this.quests = new Quests(this); this.ui = new Hud(this); this.audio = new Audio(); if (store.mute) this.audio.on = false;
    this.trees = new Trees(this.renderer, scene, this.winter > 0.5, bark, this.quality ? 105 : 55); this.fleet = new Fleet(scene, this.models); this.crowd = new Crowd(scene, this.models.people); this.furniture = new Furniture(scene, this.models.fixed); this.fixed = new Fixed(scene, this.models.fixed); w.sizes = Object.fromEntries(Object.entries(this.models.fixed).map(([k, m]) => [k, m.size])); this.traffic = new Traffic(this.net, w, this.models); this.peds = new Pedestrians(this.net, w); this.air = new AirTraffic(scene, this.models, w); this.grass = this.quality ? new Grass(scene, w, this.quality > 1 ? 110000 : 30000) : null; this.precip = new Precipitation(scene, this.quality ? 7000 : 2500); this.player = new Player(scene, w, this.models, this.camera);
    w.onTile = (t) => { this.net.add(t); this.trees.addTile(t.trees, t.group, t.S); this.air.addTile(t); this.quests.scatter(t, (x, z) => w.height(x, z)); this.furniture.dirty = this.fixed.dirty = true; this.addCars(t); addSigns(t, { turn: () => w.turn(), alive: () => w.tiles.get(t.k) === t, place: (m) => w.place(t, m) }).catch((e) => console.warn('signs', e)); this.trees.last.x = 1e9; };
    w.offTile = (t) => { this.net.remove(t); this.air.dropTile(t); this.quests.drop(t); this.furniture.dirty = this.fixed.dirty = true; };
    w.setOrigin(lon, lat); this.input = createInput($('view'), { use: () => this.use(), camera: () => { this.player.first = !this.player.first; this.player.snap = true; }, menu: () => this.menu(), horn: () => { if (this.player.mode !== 'foot') this.audio.horn(); }, digit: (n) => this.ui.digit(n), any: () => this.audio.start(), talking: () => !!this.ui.opts, driving: () => this.player.mode === 'car' || this.player.mode === 'bike' }); this.hook(); this.setupMenu();
    step('Building the streets around you', 35); await new Promise((res, rej) => { const t0 = performance.now(); const tick = () => { w.stream({ x: 0, y: 0, z: 0 }, 0); const n = [...w.tiles.values()].filter((t) => t.ready).length; step('Building the streets around you', 35 + Math.min(55, n * 14)); if (w.centreReady && (n > 3 || performance.now() - t0 > 9000)) res(); else if (performance.now() - t0 > 60000) rej(new Error('The map data did not arrive.')); else setTimeout(tick, 120); }; tick(); });
    this.standSomewhere(); if (w.tileAt(0, 0)?.src === 'missing') this.ui.note('The live map service did not answer, so only the land is here. Try again in a minute, or explore Kenosha.', '', 12000);
    step('Warming up', 95); this.applyWeather(); await this.warmUp();
    step('Ready', 100); $('hud').hidden = false; $('load').classList.add('done'); this.clock = performance.now(); this.renderer.setAnimationLoop(params.has('still') ? null : () => this.frame()); setInterval(() => this.refresh(), 600000); setInterval(() => this.applyWeather(), 30000);
    this.quests.add(0); this.ui.note(this.input.touch ? 'Drag to look. Use the stick to walk.' : 'Click to look around. W A S D to move, E to talk or get in a car, M for the menu.', '', 9000); window.earth = this; document.documentElement.dataset.ready = '1'; try { sessionStorage.removeItem('retry'); } catch { /* storage is off */ }
  }
  /** Compiles every shader now, so none stalls the first drive. */
  async warmUp() {
    const all = new THREE.Group(); for (const k of ['sedan', 'bicycle', 'plane', 'airliner']) { const o = vehicleObject(this.models[k], 0xffffff); if (/plane|airliner/.test(k)) this.air.lights(o, k === 'airliner'); all.add(o); } // planes overhead and the player's own ride are not in the scene yet
    all.position.copy(this.player.pos); all.traverse((o) => { o.frustumCulled = false; }); this.scene.add(all);
    const r = this.renderer; r.setRenderTarget(this.comp ? this.comp.passes[0].rt : null);
    const done = r.compileAsync(this.scene, this.camera).catch((e) => console.warn('shaders', e)); r.setRenderTarget(null); await Promise.race([done, new Promise((res) => setTimeout(res, 10000))]); this.frame(0.03); // the first frame adds shadows and effects
    this.scene.remove(all);
  }
  setupRenderer() {
    const q = this.quality, r = (this.renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: q === 0, powerPreference: 'high-performance', reversedDepthBuffer: true })); r.toneMapping = THREE.NeutralToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.info.autoReset = false; this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(62, 1, 0.15, 60000); this.sky = new Sky(r, this.scene);
    const s = this.sky.sun.shadow; s.mapSize.setScalar(q > 1 ? 4096 : q ? 2048 : 1024); s.bias = 0; s.normalBias = 0.1; s.radius = 1; this.shadowR = 0;
    if (q) { const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }); this.comp = new EffectComposer(r, rt); this.comp.addPass(new ScenePass(this.scene, this.camera, 4, q > 1)); this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.22, 0.6, 1); this.comp.addPass(this.bloom); this.comp.addPass(new OutputPass()); }
    const size = () => { const W = innerWidth, H = innerHeight, pr = Math.min(devicePixelRatio, q > 1 ? 2 : q ? 1.5 : 1) * (this.scale || 1); r.setPixelRatio(pr); r.setSize(W, H, false); this.comp?.setPixelRatio(pr); this.comp?.setSize(W, H); this.camera.aspect = W / H; this.camera.updateProjectionMatrix(); }; this.resize = size; size(); addEventListener('resize', size);
  }
  hook() {
    const p = this.player, last = {}; const every = (k, s) => { const t = performance.now(); if (t - (last[k] || -1e9) < s * 1000) return false; last[k] = t; return true; };
    p.onStep = (v) => this.audio.step(this.natural()); p.onNote = (t) => this.ui.note(t, '', 6000); p.onLand = () => { this.audio.bump(3); if (Math.abs(p.v) > 15 && every('land', 20)) this.quests.add(5, 'Smooth landing'); }; p.onWater = () => { if (every('water', 4)) this.ui.note('That is water. The road is the other way.'); };
    p.onBump = (v) => { this.audio.bump(v); if (v > 5 && every('bump', 3)) { this.quests.bump(v); this.quests.add(-3, 'Bump. No one is hurt, but people noticed'); } };
    this.peds.onScare = () => { if (every('scare', 4)) { this.audio.tone([880, 740], 0.15, 0.05, 'triangle'); this.quests.add(-2, 'Too close to someone on foot'); } }; this.traffic.onHonk = (c) => this.audio.horn(Math.hypot(c.x - p.x, c.z - p.z));
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.audio.ctx?.suspend(); else { this.audio.ctx?.resume(); this.clock = performance.now(); } });
  }
  addCars(t) { t.parked = []; for (let i = 0; i < t.cars.length; i += 5) { const [x, y, z, h, r] = t.cars.subarray(i, i + 5); t.parked.push({ x: x + t.x, y, z: z + t.z, h, type: parkedType((r * 13.7) % 1), color: COLORS[Math.floor(((r * 91.3) % 1) * COLORS.length)] }); } }
  standSomewhere() {
    const w = this.world, s = w.nearestStreet(0, 0, 900, (e) => e.walk || /residential|tertiary|service|unclassified/.test(e.cls)); let x = 0, z = 0, h = 0; const open = !w.blocked(0, 0, w.height(0, 0)) && w.waterAt(0, 0) == null; if (open && (!s || s.d > 45)) { if (s) h = Math.atan2(s.x, s.z); } else if (s) { const o = s.e.walk ? s.e.w / 2 + 2.6 : 1.5; x = s.x - s.dz * o; z = s.z + s.dx * o; h = Math.atan2(s.dx, s.dz); }
    const hParam = parseFloat(params.get('h')); if (Number.isFinite(hParam)) h = (-hParam * Math.PI) / 180 + Math.PI; const m = params.get('mode'); this.player.place(x, z, h); if (['foot', 'bicycle', 'sedan', 'suv', 'pickup', 'bus', 'plane', 'airport'].includes(m)) this.ride(m);
  }

  // --- weather and light
  now() { const real = new Date(); if (this.timeMode === 'live') return real; const off = this.weather.offset * 1000, l = new Date(real.getTime() + off); l.setUTCHours(+this.timeMode, 20, 0, 0); return new Date(l.getTime() - off); }
  localHour() { const l = new Date(this.now().getTime() + this.weather.offset * 1000); return l.getUTCHours() + l.getUTCMinutes() / 60; }
  temp(c) { return this.metric ? `${Math.round(c)}°C` : `${Math.round((c * 9) / 5 + 32)}°F`; }
  async refresh() { const [lon, lat] = this.world.frame.toLonLat(this.player.x, this.player.z); try { this.live = await fetchWeather(lon, lat); this.applyWeather(); } catch { /* keep the last reading */ } }
  applyWeather() {
    const L = this.live; this.weather = this.wxMode === 'live' ? L : { ...L, ...toScene({ temperature_2m: L.temp, wind_speed_10m: L.windKmh, wind_direction_10m: L.windDir, ...PRESETS[this.wxMode] }), live: false }; const wx = this.weather, [lon, lat] = this.world?.frame && this.player ? this.world.frame.toLonLat(this.player.x, this.player.z) : this.spawn, d = this.now(); this.sky.set(sunPosition(d, lon, lat), moonPosition(d, lon, lat), wx); U.uWet.value = wx.wet; U.uSnow.value = wx.ground; U.uWind.value.set(...wx.wind);
    const day = (d.getTime() - Date.UTC(d.getUTCFullYear(), 0, 1)) / 864e5, cold = Math.cos(((day - 15) / 365) * 6.2832) * Math.sign(lat || 1), k = Math.min(1, Math.max(0, (Math.abs(lat) - 30) / 10)); this.winter = Math.max(0, Math.min(1, cold * 1.6 - 0.1)) * k; U.uWinter.value = this.winter; const h = this.localHour(); U.uLate.value = h > 23 || h < 5 ? 1 : h > 21.5 ? 0.45 : 0; setHeadlights(Math.max(U.uNight.value, wx.cloud > 0.9 || wx.visibility < 5000 ? 0.3 : 0)); this.precip?.set(wx, this.scene.fog.color); this.renderer.toneMappingExposure = this.sky.exposure; if (this.bloom) this.bloom.threshold = 2.3 - 1.3 * U.uNight.value; /* by day only the sun and lamps glow, never a white wall */ this.density = (h < 5 ? 0.18 : h < 7 ? 0.5 : h > 21 ? 0.45 : 1) * (wx.rain || wx.snow ? 0.65 : 1);
    if (this.ui) { this.ui.text('wxT', wx.temp == null ? '' : this.temp(wx.temp)); this.ui.text('wxL', wx.live ? wx.label : `${wx.label} (${this.wxMode === 'live' ? 'service offline' : 'chosen'})`); }
  }
  natural() { const w = this.world, s = w.nearestStreet(this.player.x, this.player.z, 9, () => true); return !s || s.d > s.e.w / 2 + 3.6 || (s.e.walk && s.d > s.e.w / 2 + 0.2 && s.d < s.e.w / 2 + 1.8); }

  // --- doing things
  nearestCar(r = 4.2) { const p = this.player; let best = null, bd = r; for (const t of this.world.tiles.values()) for (const c of t.parked || []) { const d = Math.hypot(c.x - p.x, c.z - p.z); if (d < bd) { bd = d; best = { c, t }; } } return best; }
  option() {
    const p = this.player; if (this.ui.opts) return null; if (p.mode !== 'foot') { if (Math.abs(p.v) > 3 || p.air) return null; const q = this.closePerson(5); if (q && !q.waits && p.mode === 'car' && Math.abs(p.v) < 0.5) return null; return { text: p.mode === 'plane' ? 'Climb out' : p.mode === 'bike' ? 'Get off' : 'Get out', go: () => this.getOut(), quiet: Math.abs(p.v) > 0.6 }; }
    const l = this.quests.near(); if (l) return { text: 'Pick up litter', go: () => this.quests.pick(l) }; const q = this.closePerson(2.6); if (q) return { text: q.name ? `Talk to ${q.name}` : 'Say hello', go: () => { this.quests.talk(q); this.audio.blip(); } }; const pl = this.air.parked.find((o) => Math.hypot(o.position.x - p.x, o.position.z - p.z) < 5); if (pl) return { text: 'Fly this plane', go: () => { this.scene.remove(pl); this.air.parked = this.air.parked.filter((o) => o !== pl); p.enter('plane', this.models.plane, 0xf2f2ee, pl.position.x, pl.position.z, pl.rotation.y); this.ui.note('Hold W to build speed along the runway, then S to lift off.', '', 7000); } }; const c = this.nearestCar(); if (c) return { text: c.c.type === 'bicycle' ? 'Ride this bike' : 'Borrow this car', go: () => { c.t.parked = c.t.parked.filter((x) => x !== c.c); this.sit(c.c.type, c.c.color, c.c.x, c.c.z, c.c.h); } }; return null;
  }
  closePerson(r) { const p = this.player; let b = null, bd = r; for (const q of this.peds.list) { const d = Math.hypot(q.x - p.x, q.z - p.z); if (d < bd && !q.scare) { bd = d; b = q; } } return b; }
  use() { if (this.ui.opts) return; this.option()?.go(); }
  sit(type, color, x, z, h) { this.player.enter(type, this.models[type], color, x, z, h); this.audio.start(); this.audio.burst(220, 0.18, 0.3, 'lowpass'); }
  getOut() { const i = this.player.exit(), t = this.world.tileAt(i.x, i.z); this.audio.burst(220, 0.18, 0.3, 'lowpass'); if (i.type === 'plane') return; t?.parked?.push({ x: i.x, y: i.y, z: i.z, h: i.h, type: i.type, color: i.color }); }
  /** Menu shortcuts: bring a vehicle to the player. */
  ride(kind) {
    const p = this.player, w = this.world; if (p.mode !== 'foot') { if (p.mode === 'plane') p.leaveObject(), (p.mode = 'foot'); else this.getOut(); } if (kind === 'foot') { p.place(p.x, p.z, p.h); return; } const col = COLORS[(Math.random() * COLORS.length) | 0];
    if (kind === 'plane') { let best = null; for (const t of w.tiles.values()) for (const r of t.runways || []) { const x = t.x + r[0], z = t.z + r[1], d = Math.hypot(x - p.x, z - p.z); if (d < 3500 && (!best || d < best.d)) best = { d, x, z, h: Math.atan2(r[2] - r[0], r[3] - r[1]) }; } if (best && Math.hypot(best.x - p.x, best.z - p.z) < 2500) { p.enter('plane', this.models.plane, 0xf2f2ee, best.x + Math.sin(best.h) * 40, best.z + Math.cos(best.h) * 40, best.h); this.ui.note('Hold W to build speed, then S to lift off.', '', 7000); } else { p.enter('plane', this.models.plane, 0xf2f2ee, p.x, p.z, p.h, w.height(p.x, p.z) + 170); p.v = 46; p.throttle = 0.7; p.tilt = 0.03; this.ui.note('You have control. S climbs, W dives, A and D bank.', '', 7000); } p.snap = true; return; }
    if (kind === 'airport') { const c = this.cities.find((q) => q.runways?.length && w.city(...lonLatToTile(...w.frame.toLonLat(p.x, p.z)).map(Math.floor)) === q); if (c) location.href = `play.html?lon=${c.runways[0][0]}&lat=${c.runways[0][1]}&name=${encodeURIComponent('Kenosha Regional Airport')}`; return; }
    const s = w.nearestStreet(p.x, p.z, 400, (e) => !/motorway|alley/.test(e.cls)); const x = s ? s.x - s.dz * Math.min(1.8, s.e.w / 4) : p.x, z = s ? s.z + s.dx * Math.min(1.8, s.e.w / 4) : p.z, h = s ? Math.atan2(s.dx, s.dz) : p.h; this.sit(kind, col, x, z, h);
  }
  setWaypoint(w) { this.waypoint = w; if (!this.quests.job) this.ui.job(w ? `Find ${w.name}` : null); }
  menu() { const m = $('menu'); if (m.open) return m.close(); if (this.ui.opts) this.ui.closeTalk(); for (const q of this.peds.list) if (!q.waits) q.talk = false; const [lon, lat] = this.world.frame.toLonLat(this.player.x, this.player.z); $('svLink').href = `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${lat.toFixed(6)},${lon.toFixed(6)}&heading=${Math.round((((Math.PI - this.player.yaw) * 180) / Math.PI + 720) % 360)}`; this.input.pause(true); this.paused = true; m.showModal(); }
  setupMenu() {
    const m = $('menu'), save = () => localStorage.setItem('earth-settings', JSON.stringify(this.settings)); m.addEventListener('close', () => { this.paused = false; this.input.pause(false); this.clock = performance.now(); }); $('resume').onclick = () => m.close();
    $('rides').replaceChildren(...[['foot', 'Walk'], ['bicycle', 'Bicycle'], ['sedan', 'Sedan'], ['suv', 'SUV'], ['pickup', 'Pickup'], ['bus', 'City bus'], ['plane', 'Light plane'], ...(this.cities.length ? [['airport', 'Go to the airport']] : [])].map(([k, l]) => { const b = document.createElement('button'); b.textContent = l; b.onclick = () => { m.close(); this.ride(k); }; return b; }));
    $('wxSel').value = this.wxMode; $('timeSel').value = this.timeMode; $('wxSel').onchange = (e) => { this.wxMode = e.target.value; this.applyWeather(); }; $('timeSel').onchange = (e) => { this.timeMode = e.target.value; this.applyWeather(); }; $('qSel').value = String(this.quality); $('qSel').onchange = (e) => { this.settings.q = +e.target.value; save(); const [lon, lat] = this.world.frame.toLonLat(this.player.x, this.player.z), u = new URL(location.href); u.searchParams.set('lon', lon.toFixed(6)); u.searchParams.set('lat', lat.toFixed(6)); u.searchParams.delete('q'); location.href = u; };
    const snd = () => { $('sndBtn').textContent = this.audio.on ? 'Sound on' : 'Sound off'; }, unit = () => { $('unitBtn').textContent = this.metric ? 'Kilometres' : 'Miles'; }; snd(); unit(); $('sndBtn').onclick = () => { this.audio.start(); this.settings.mute = !this.audio.toggle(); save(); snd(); }; $('unitBtn').onclick = () => { this.metric = this.settings.metric = !this.metric; save(); unit(); this.applyWeather(); };
  }

  // --- every frame
  frame(forceDt) { const t = performance.now(), dt = forceDt ?? Math.min(0.05, (t - this.clock) / 1000); this.clock = t; if (!this.paused) this.update(dt); this.draw(); if (forceDt == null) this.adapt(t); }
  adapt(t) { this.fc = (this.fc || 0) + 1; if (!this.ft) this.ft = t; if (t - this.ft > 4000) { const fps = (this.fc * 1000) / (t - this.ft); this.fc = 0; this.ft = t; if (!document.hidden && !this.paused) { const s = this.scale || 1, n = fps < 32 ? Math.max(0.55, s - 0.15) : fps > 57 && s < 1 ? Math.min(1, s + 0.1) : s; if (n !== s && !(n > s && this.wasSlow)) { if (n < s) this.wasSlow = (this.dips = (this.dips || 0) + 1) > 2; this.scale = n; this.resize(); } } } }
  obstacles() { const p = this.player, out = []; for (const t of this.world.tiles.values()) { if (!t.ready || p.x < t.x - 20 || p.z < t.z - 20 || p.x > t.x + t.S + 20 || p.z > t.z + t.S + 20) continue; const lx = p.x - t.x, lz = p.z - t.z, a = t.trees; for (let i = 0; i < a.length; i += 5) if (Math.abs(a[i] - lx) < 9 && Math.abs(a[i + 2] - lz) < 9) out.push({ x: a[i] + t.x, z: a[i + 2] + t.z, r: 0.28 }); for (const [b, n] of [[t.lamps, 5], [t.signals, 7]]) for (let i = 0; i < b.length; i += n) if (Math.abs(b[i] - lx) < 9 && Math.abs(b[i + 2] - lz) < 9) out.push({ x: b[i] + t.x, z: b[i + 2] + t.z, r: 0.14 }); for (const c of t.parked || []) if (Math.abs(c.x - p.x) < 14 && Math.abs(c.z - p.z) < 14 && c.type !== 'bicycle') for (const o of [-1.35, 0, 1.35]) out.push({ x: c.x + Math.sin(c.h) * o, z: c.z + Math.cos(c.h) * o, r: 0.9 }); } for (const c of this.traffic.cars) if (Math.abs(c.x - p.x) < 16 && Math.abs(c.z - p.z) < 16) for (const o of [-1.35, 0, 1.35]) out.push({ x: c.x + Math.sin(c.h) * o, z: c.z + Math.cos(c.h) * o, r: 0.95, hit: (_, v, nx, nz) => { c.v *= 0.3; c.px = (c.px || 0) + nx * v * 0.05; c.pz = (c.pz || 0) + nz * v * 0.05; } }); return out; }
  update(dt) {
    const p = this.player, w = this.world, wx = this.weather, k = this.input; k.poll(); if (this.ui.opts) { k.x = k.y = 0; } U.uTime.value += dt; this.t = (this.t || 0) + dt; const grip = Math.max(0.42, 1 - wx.wet * 0.25 - wx.ground * 0.45); p.onGrass = p.mode !== 'foot' && p.mode !== 'plane' && this.natural();
    const obs = p.mode === 'foot' || p.mode === 'plane' ? [] : this.obstacles(); const n = Math.max(1, Math.ceil(dt / 0.02)); for (let i = 0; i < n; i++) p.update(dt / n, k, grip, obs);
    this.st = (this.st || 0) - dt; if (this.st <= 0) { this.st = 0.4; w.stream(p, p.y - w.height(p.x, p.z)); if (Math.hypot(p.x, p.z) > 24000) { const [lon, lat] = w.frame.toLonLat(p.x, p.z), u = new URL(location.href); u.searchParams.set('lon', lon.toFixed(6)); u.searchParams.set('lat', lat.toFixed(6)); u.searchParams.set('mode', p.mode === 'plane' ? 'plane' : p.mode === 'foot' ? 'foot' : p.type); u.searchParams.delete('name'); location.href = u; } }
    const me = { x: p.x, y: p.y, z: p.z, r: p.mode === 'foot' ? 0.5 : p.type === 'bus' ? 5 : 1.6, player: true, v: Math.abs(p.v), fx: Math.sin(p.h) * Math.sign(p.v || 1), fz: Math.cos(p.h) * Math.sign(p.v || 1) }, others = p.mode === 'plane' && p.air ? [] : [me]; for (const q of this.peds.list) others.push(q);
    this.traffic.update(dt, p, others, this.density, grip); const threats = p.mode === 'car' || p.mode === 'bike' ? [me] : []; this.peds.update(dt, p, this.density, threats); this.air.update(dt, p, U.uNight.value, this.t); this.quests.update(dt); this.furniture.signals(this.traffic.t);
    const o = this.option(); this.ui.prompt(o && !o.quiet ? o.text : null); this.ut = (this.ut || 0) - dt; if (this.ut <= 0) { this.ut = 0.12; this.hud(); }
    const wd = this.wd = (this.wd || 0) - dt; if (wd <= 0) { this.wd = 0.7; let d = 1; for (const [a, r] of [[0, 0], [0, 40], [1.57, 40], [3.14, 40], [4.71, 40], [0.8, 110], [2.4, 110], [4, 110], [5.5, 110]]) if (w.waterAt(p.x + Math.sin(a) * r, p.z + Math.cos(a) * r) != null) { d = r / 130; break; } this.nearInfo = { water: 1 - d, traffic: Math.min(1, this.traffic.cars.reduce((s, c) => s + c.v / 14 / (1 + ((c.x - p.x) ** 2 + (c.z - p.z) ** 2) / 900), 0)) }; } this.audio.update(p, wx, this.nearInfo);
  }
  hud() {
    const p = this.player, w = this.world, s = w.nearestStreet(p.x, p.z, 70), alt = p.y - w.height(p.x, p.z); if (p.mode === 'plane' && alt > 40) this.ui.text('street', this.placeName); else this.ui.text('street', s?.e.name || (w.waterAt(p.x, p.z) != null ? 'Open water' : this.placeName));
    const d = new Date(this.now().getTime() + this.weather.offset * 1000); this.ui.text('clock', `${d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' })}${this.weather.tz ? ` ${this.weather.tz}` : ''}`); const v = Math.abs(p.v); this.ui.show('dash', p.mode !== 'foot'); if (p.mode !== 'foot') { this.ui.text('speed', String(Math.round(v * (this.metric ? 3.6 : 2.237)))); this.ui.text('unit', this.metric ? 'km/h' : 'mph'); this.ui.text('extra', p.mode === 'plane' ? `${p.stall ? 'Stalling: nose down. ' : ''}${this.metric ? `${Math.round(alt)} m` : `${Math.round((alt * 3.281) / 10) * 10} ft`} up, throttle ${Math.round(p.throttle * 100)}%` : s?.e.speed && p.mode === 'car' ? `Limit ${this.metric ? s.e.speed : Math.round(s.e.speed / 1.609)}` : ''); }
    this.ui.map(this.quests.target());
  }
  lights() { // street lamps, headlights and shopfront spill, painted into the light map
    const a = this.world.pools, p = this.player, night = U.uNight.value; let n = 0; const put = (x, z, r, h, R, G, B, beam) => { if (n < 900 && Math.abs(x - p.x) < 260 && Math.abs(z - p.z) < 260) { a.set([x, z, r, h, R, G, B, beam], n * 8); n++; } }; if (night > 0.02) {
      for (const t of this.world.tiles.values()) { if (!t.ready || p.x < t.x - 230 || p.z < t.z - 230 || p.x > t.x + t.S + 230 || p.z > t.z + t.S + 230) continue; for (let i = 0; i < t.lamps.length; i += 5) { const x = t.lamps[i] + t.x, z = t.lamps[i + 2] + t.z, hd = t.lamps[i + 3], m = t.lamps[i + 4]; put(x + Math.sin(hd) * 1.8, z + Math.cos(hd) * 1.8, m ? 21 : 16, 0, 1.35 * night, 1.1 * night, 0.78 * night, 0); } }
      const car = (x, z, h, k = 1) => { put(x + Math.sin(h) * 2, z + Math.cos(h) * 2, 30 * k, h, 2.3 * night * k, 2.15 * night * k, 1.85 * night * k, 1); put(x - Math.sin(h) * 3, z - Math.cos(h) * 3, 4, 0, 0.7 * night, 0.05, 0.03, 0); }; for (const c of this.traffic.cars) car(c.x, c.z, c.h); if (p.mode === 'car') car(p.x, p.z, p.h, 1.35); else if (p.mode === 'bike') car(p.x, p.z, p.h, 0.6); }
    U.uLightY.value = this.world.height(p.x, p.z); this.world.updateLights(p, n);
  }
  draw() {
    const p = this.player, w = this.world, c = this.camera; U.uCam.value.copy(c.position); w.updateClips(p); this.fixed.update(c.position, w.tiles.values()); this.trees.update(c.position, w.tiles.values()); this.grass?.update(p); this.lights();
    const L = this.lookM ||= new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0); this.fleet.begin(c.position); this.traffic.draw(this.fleet); const reach = this.quality ? 230 : 130; const bikes = (this.bikes ||= new THREE.Group()); if (!bikes.parent) this.scene.add(bikes);
    for (const t of w.tiles.values()) { if (!t.parked || p.x < t.x - reach || p.z < t.z - reach || p.x > t.x + t.S + reach || p.z > t.z + t.S + reach) continue; for (const k of t.parked) { if (Math.abs(k.x - p.x) > reach || Math.abs(k.z - p.z) > reach || !TRAFFIC.includes(k.type)) continue; L.compose(v.set(k.x, k.y + 0.02, k.z), q.setFromAxisAngle(up, k.h), one); this.fleet.add(k.type, L, k.color); } } this.fleet.end();
    this.crowd.begin(c.position); this.peds.draw(this.crowd); if (!p.first) { if (p.mode === 'foot') this.crowd.add(p.x, p.y - (p.swim ? 0 : 0), p.z, p.h, p.look, p.phase, p.stride, 0, p.swim ? 0.5 : 0); else if (p.mode === 'bike') this.crowd.add(p.x - Math.sin(p.h) * 0.25, p.y + 0.02, p.z - Math.cos(p.h) * 0.25, p.h, p.look, p.phase, 0, 3); } this.crowd.end(); this.furniture.update(p, w, this.quests.litter, U.uNight.value);
    const R = p.mode === 'plane' ? Math.min(700, 120 + (p.y - w.height(p.x, p.z)) * 1.6) : this.quality > 1 ? 110 : 85, s = this.sky.sun, sc = s.shadow.camera; if (Math.abs(R - this.shadowR) > this.shadowR * 0.12) { this.shadowR = R; sc.left = sc.bottom = -R; sc.right = sc.top = R; sc.near = 1; sc.far = R * 8 + 400; sc.updateProjectionMatrix(); s.shadow.normalBias = R * 0.0026; }
    const f = p.mode === 'plane' ? 0.4 : 0.55, tx = p.x + Math.sin(p.yaw) * R * f, tz = p.z + Math.cos(p.yaw) * R * f, g = (R * 2) / s.shadow.mapSize.x * 8, ty = w.height(p.x, p.z); s.target.position.set(Math.round(tx / g) * g, Math.round(ty), Math.round(tz / g) * g); s.position.copy(s.target.position).addScaledVector(this.sky.dir, R * 4 + 150); s.castShadow = s.intensity > 0.05 && (this.quality > 0 || p.y - ty < 90); // from high up, Light skips drawing the city a second time for shadows
    this.renderer.info.reset(); if (this.comp) this.comp.render(); else this.renderer.render(this.scene, c); this.ui.marker(this.quests.target(), c, innerWidth, innerHeight);
  }
}
const game = new Game(); window.game = game;
game.start().catch((e) => { console.error(e); $('loadStep').textContent = /webgl/i.test(String(e)) ? 'This browser could not start 3D graphics. Turn on hardware acceleration, or try another browser.' : `Earth could not load this place. ${e.message || ''}`; $('loadTip').innerHTML = '<a class="btn" href="./">Pick another place</a>'; });
