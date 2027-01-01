// Streams map tiles around the player and answers questions about them:
// how high is the ground, what is solid, which street is this.
import * as THREE from 'three';
import { Frame, Z, FAR_Z, isDry } from './geo.js';
import { N, sampler } from './worker/dem.js';
import { groundMaterial, buildingMaterial, waterMaterial, bankMaterial } from './render/materials.js';
import { U } from './render/shared.js';

const flatMat = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, depthTest: false, depthWrite: false, vertexShader: 'precision highp float; in vec2 position; in vec4 aCol; uniform mat4 projectionMatrix,viewMatrix,modelMatrix; out vec4 c; void main(){c=aCol;gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position.x,0.,position.y,1.);}', fragmentShader: 'precision highp float; in vec4 c; out vec4 o; void main(){o=c;}' });
const geo = (attrs, idx) => { const g = new THREE.BufferGeometry(); for (const [k, [a, n, norm]] of Object.entries(attrs)) g.setAttribute(k, new THREE.BufferAttribute(a, n, !!norm)); g.setIndex(new THREE.BufferAttribute(idx, 1)); if (attrs.position[1] === 2) g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6); return g; };
const PHOTO = 'https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile';
const inUS = (lon, lat) => (lon > -125.5 && lon < -66 && lat > 24 && lat < 49.6) || (lon > -170 && lon < -129 && lat > 51 && lat < 72) || (lon > -161 && lon < -154 && lat > 18 && lat < 23);

class Clip { // a square top-down picture of the ground that follows the player
  constructor(px, size, step, samples) { this.rt = new THREE.WebGLRenderTarget(px, px, { samples, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.rt.texture.anisotropy = 12; this.size = size; this.step = step; this.x = this.z = 1e9; this.cam = new THREE.OrthographicCamera(size / 2, -size / 2, size / 2, -size / 2, 0, 200); this.cam.up.set(0, 0, -1); }
}

export class World {
  constructor(renderer, scene, cities, quality) {
    this.renderer = renderer; this.scene = scene; this.cities = cities; this.q = quality; this.tiles = new Map(); this.far = new Map(); this.version = 0; this.pending = new Map(); this.seq = 0; this.onTile = null; this.offTile = null; this.status = { live: true, missing: 0 };
    this.workers = Array.from({ length: Math.min(3, Math.max(1, (navigator.hardwareConcurrency || 4) - 2)) }, () => { const w = new Worker(new URL('./worker/index.js', import.meta.url), { type: 'module' }); w.onmessage = ({ data }) => { const p = this.pending.get(data.id); this.pending.delete(data.id); w.busy--; p?.res(data); }; w.onerror = () => { w.dead = true; for (const [id, p] of this.pending) if (p.w === w) { this.pending.delete(id); p.res({ error: 'tile worker failed' }); } w.busy = 0; }; w.busy = 0; return w; });
    this.flat = new THREE.Scene(); this.water = waterMaterial(); this.bank = bankMaterial(); const hq = quality > 0;
    this.near = quality > 1 ? new Clip(3072, 110, 10, 4) : new Clip(hq ? 2048 : 1024, 150, 12, hq ? 4 : 0); this.mid = new Clip(quality > 1 ? 4096 : hq ? 2048 : 1024, 900, 80, 0); U.uNear.value = this.near.rt.texture; U.uMid.value = this.mid.rt.texture;
    this.lightRT = new THREE.WebGLRenderTarget(512, 512, { type: THREE.HalfFloatType, depthBuffer: false }); U.uLight.value = this.lightRT.texture; this.lightScene = new THREE.Scene(); this.lightCam = new THREE.OrthographicCamera(210, -210, 210, -210, 0, 200); this.lightCam.up.set(0, 0, -1);
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1], 3)); g.setIndex([0, 2, 1, 0, 3, 2]); this.pools = new Float32Array(900 * 8); this.poolBuf = new THREE.InstancedInterleavedBuffer(this.pools, 8); g.setAttribute('aA', new THREE.InterleavedBufferAttribute(this.poolBuf, 4, 0)); g.setAttribute('aB', new THREE.InterleavedBufferAttribute(this.poolBuf, 4, 4)); g.instanceCount = 0;
    // aA: x, z, radius, heading (0 radius shape = round); aB: rgb, beam (1 = car headlight cone)
    const pm = new THREE.ShaderMaterial({ side: THREE.DoubleSide, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, vertexShader: 'attribute vec4 aA,aB; varying vec2 q; varying vec4 c; void main(){ q=position.xz; c=aB; float s=sin(aA.w),k=cos(aA.w); vec2 l=position.xz*aA.z; if(aB.a>.5)l=vec2(position.x*aA.z*.42,(position.z*.5+.5)*aA.z); vec2 w=vec2(l.x*k+l.y*s,-l.x*s+l.y*k)+aA.xy; gl_Position=projectionMatrix*viewMatrix*vec4(w.x,0.,w.y,1.); }', fragmentShader: 'varying vec2 q; varying vec4 c; void main(){ float a; if(c.a>.5){ float t=q.y*.5+.5; a=smoothstep(1.,.15,abs(q.x)/(.22+.8*t))*smoothstep(1.,.25,t)*smoothstep(0.,.08,t); } else { float d=length(q); a=pow(max(0.,1.-d),1.6); } gl_FragColor=vec4(c.rgb*a*.25,1.); }' });
    this.poolMesh = new THREE.Mesh(g, pm); this.poolMesh.frustumCulled = false; this.lightScene.add(this.poolMesh);
  }
  setOrigin(lon, lat) {
    for (const k of [...this.tiles.keys()]) this.drop(k); for (const k of [...this.far.keys()]) this.dropFar(k);
    this.frame = new Frame(lon, lat); this.near.x = this.mid.x = 1e9; this.base = [92 / 255, 106 / 255, 62 / 255];
  }
  /** Midwest houses and shops only suit the north-eastern United States and its neighbours. */
  modelSizes(z, x, y) { if (!this.sizes || z !== Z) return null; const [lon, lat] = this.frame.toLonLat((x + 0.5 - this.frame.ox) * this.frame.S, (y + 0.5 - this.frame.oy) * this.frame.S); return lon > -98 && lon < -71 && lat > 37.5 && lat < 47.5 ? this.sizes : null; }
  city(tx, ty) { return this.cities.find((c) => tx >= c.tiles[0] && ty >= c.tiles[1] && tx <= c.tiles[2] && ty <= c.tiles[3]); }
  ask(z, x, y, S, city) { const live = this.workers.filter((w) => !w.dead); if (!live.length) return Promise.resolve({ error: 'tile worker failed' }); return new Promise((res) => { const id = ++this.seq, w = live.reduce((a, b) => (b.busy < a.busy ? b : a)); w.busy++; this.pending.set(id, { res, w }); w.postMessage({ id, z, x, y, S, baked: city && new URL(`data/${city.id}`, document.baseURI).href, waterLevel: city?.waterLevel, lat: this.frame.lat, dry: isDry(this.frame.lon, this.frame.lat), models: this.modelSizes(z, x, y) }); }); }

  /** Once the player is moving about, new map pieces take turns, one step per frame, so none of them holds up the picture. */
  turn() {
    if (!this.centreReady) return Promise.resolve();
    return new Promise((res) => { (this.queue ||= []).push(res); if (this.queue.length === 1) this.nextTurn(performance.now()); });
  }
  nextTurn(t0) { // where frames are slow, more steps go into each, so the map still keeps up with a car
    let done = false; const go = () => { if (done) return; done = true; const t = performance.now(), n = Math.min(4, Math.max(1, Math.round((t - t0) / 16))); for (const res of this.queue.splice(0, n)) res(); if (this.queue.length) this.nextTurn(t); };
    requestAnimationFrame(go); setTimeout(go, 100);
  }
  /** Adds a mesh and draws it once even off screen, so its data reaches the graphics card now and not when the player turns. */
  place(t, m) { m.frustumCulled = false; m.onAfterRender = () => { m.frustumCulled = true; m.onAfterRender = () => {}; }; t.group.add(m); m.updateMatrixWorld(); }

  async trickle(t, k, list) { if (!this.centreReady) return list.forEach((m) => m.isMesh && m.frustumCulled && this.place(t, m)); for (const m of list) m.visible = false; for (let i = 0; i < list.length; i += 3) { await this.turn(); if (this.tiles.get(k) !== t) return; for (const m of list.slice(i, i + 3)) { m.visible = true; if (m.isMesh && m.frustumCulled) this.place(t, m); } } }

  /** Load what is close, forget what is far. */
  stream(pos, altitude) {
    const f = this.frame, tx = Math.floor(f.ox + pos.x / f.S), ty = Math.floor(f.oy + pos.z / f.S), want = new Set(), R = 1;
    for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) want.add(`${tx + i}/${ty + j}`);
    for (const k of this.tiles.keys()) { const [x, y] = k.split('/').map(Number); if (Math.abs(x - tx) > R + 1 || Math.abs(y - ty) > R + 1) this.drop(k); }
    const order = [...want].sort((a, b) => { const d = (k) => { const [x, y] = k.split('/').map(Number); return Math.hypot(x + 0.5 - f.ox - pos.x / f.S, y + 0.5 - f.oy - pos.z / f.S); }; return d(a) - d(b); });
    for (const k of order) if (!this.tiles.has(k) && this.pending.size < 6) this.load(k);
    const fx = Math.floor((f.ox + pos.x / f.S) / 4), fy = Math.floor((f.oy + pos.z / f.S) / 4), FR = altitude > 500 ? 3 : 2;
    for (const k of this.far.keys()) { const [x, y] = k.split('/').map(Number); if (Math.abs(x - fx) > FR + 1 || Math.abs(y - fy) > FR + 1) this.dropFar(k); }
    if (this.tiles.get(`${tx}/${ty}`)?.ready) for (let r = 0; r <= FR; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (Math.max(Math.abs(i), Math.abs(j)) === r && !this.far.has(`${fx + i}/${fy + j}`) && this.pending.size < 4) this.loadFar(`${fx + i}/${fy + j}`);
    // hide the coarse ground only under a full block of ready detail
    let all = true; for (const k of want) if (!this.tiles.get(k)?.ready) all = false;
    if (all) { const [x, z] = f.tileOrigin(tx - R, ty - R), w = (2 * R + 1) * f.S; U.uDetail.value.set(x + 1, z + 1, x + w - 1, z + w - 1); } else { const t = this.tiles.get(`${tx}/${ty}`); if (t?.ready) U.uDetail.value.set(t.x + 1, t.z + 1, t.x + t.S - 1, t.z + t.S - 1); else U.uDetail.value.set(1e9, 1e9, -1e9, -1e9); }
    this.centreReady = !!this.tiles.get(`${tx}/${ty}`)?.ready;
  }
  async load(k) {
    const [tx, ty] = k.split('/').map(Number), f = this.frame, S = f.S, [x, z] = f.tileOrigin(tx, ty), t = { k, tx, ty, x, z, S, ready: false, group: new THREE.Group() }; this.tiles.set(k, t);
    const { out, src, error } = await this.ask(Z, tx, ty, S, this.city(tx, ty)); if (this.tiles.get(k) !== t) return; if (error) { console.warn('tile', k, error); this.status.missing++; } if (!out) { this.tiles.delete(k); return; }
    t.src = src; Object.assign(t, { grid: out.grid, H: sampler(out.grid, S), trees: out.trees, lamps: out.lamps, signals: out.signals, stops: out.stops, cars: out.cars, edges: out.edges, places: out.places, runways: out.runways, footways: out.footways, waters: out.waters, beaches: out.beaches, misc: out.misc, signs: out.signs, deckList: out.deckList });
    const gone = async () => { await this.turn(); return this.tiles.get(k) !== t; };
    if (await gone()) return; t.group.position.set(x, 0, z); t.group.updateMatrixWorld(); this.flatten(t, out, 1024); if (await gone()) return;
    t.ground = groundMaterial(t.tex.texture, S); const g = new THREE.Mesh(geo({ position: [out.terrain.pos, 3], normal: [out.terrain.nor, 4, true] }, out.terrain.idx), t.ground); g.receiveShadow = true; this.place(t, g); this.addWater(t, out.water); this.scene.add(t.group);
    t.wall = buildingMaterial(S, x, z); t.swapWall = buildingMaterial(S, x, z, true); t.models = out.models || [];
    for (const b of [...out.buildings, out.decks, out.swap]) { if (!b.idx.length) continue; if (await gone()) return; const nor = new Int8Array((b.nor.length / 3) * 4); for (let i = 0, j = 0; i < b.nor.length; i += 3, j += 4) { nor[j] = b.nor[i]; nor[j + 1] = b.nor[i + 1]; nor[j + 2] = b.nor[i + 2]; } const m = new THREE.Mesh(geo({ position: [b.pos, 3], normal: [nor, 4, true], aF: [b.uv, 2], aI: [b.info, 4], aC: [b.col, 3, true], ...(b.at && { aAt: [b.at, 2] }) }, b.idx), b.at ? t.swapWall : t.wall); m.castShadow = !b.at; m.receiveShadow = true; m.geometry.computeBoundingSphere(); this.place(t, m); }
    if (await gone()) return; this.indexSolids(t, out.solids); t.group.updateMatrixWorld(true); t.ready = true; this.version++; const own = t.group.children.length; this.onTile?.(t);
    this.trickle(t, k, t.group.children.slice(own)); // trees and signs, a few at a time
    for (const c of [this.near, this.mid]) { const r = c.size / 2; if (c.x > x - r && c.z > z - r && c.x < x + S + r && c.z < z + S + r) c.x = 1e9; } // redraw a close-up only if this tile is in it
    const [lon, lat] = f.toLonLat(x + S / 2, z + S / 2); if (inUS(lon, lat)) this.photo(tx, ty, Z, 2, (tex) => { if (this.tiles.get(k) !== t) return tex.dispose(); t.photo = tex; for (const m of [t.ground, t.wall, t.swapWall]) { m.userData.img.value = tex; m.userData.has.value = 1; } });
  }
  async loadFar(k) {
    const [tx, ty] = k.split('/').map(Number), f = this.frame, S = f.S * 4, [x, z] = f.tileOrigin(tx * 4, ty * 4), t = { k, x, z, S, group: new THREE.Group(), ready: false }; this.far.set(k, t);
    const city = this.cities.find((c) => tx >= c.tiles[0] >> 2 && ty >= c.tiles[1] >> 2 && tx <= c.tiles[2] >> 2 && ty <= c.tiles[3] >> 2);
    const { out } = await this.ask(FAR_Z, tx, ty, S, city); if (this.far.get(k) !== t || !out) return; await this.turn(); if (this.far.get(k) !== t) return;
    this.flatten(t, out, 512); t.ground = groundMaterial(t.tex.texture, S, true); const p = out.terrain.pos; for (let i = 1; i < p.length; i += 3) p[i] -= 1.5;
    t.group.position.set(x, 0, z); const g = new THREE.Mesh(geo({ position: [p, 3], normal: [out.terrain.nor, 4, true] }, out.terrain.idx), t.ground); t.group.add(g); this.addWater(t, out.water, -0.6); this.scene.add(t.group); t.ready = true;
    const [lon, lat] = f.toLonLat(x + S / 2, z + S / 2); if (inUS(lon, lat)) this.photo(tx, ty, FAR_Z, 2, (tex) => { if (this.far.get(k) !== t) return tex.dispose(); t.photo = tex; t.ground.userData.img.value = tex; t.ground.userData.has.value = 1; });
  }
  addWater(t, w, dy = 0) {
    if (w.idx.length) { const n = new Int8Array((w.pos.length / 3) * 4); for (let i = 1; i < n.length; i += 4) n[i] = 127; const m = new THREE.Mesh(geo({ position: [w.pos, 3], normal: [n, 4, true] }, w.idx), this.water); m.position.y = dy; m.receiveShadow = true; t.group.add(m); }
    if (w.bankIdx.length) { const g = geo({ position: [w.bank, 3] }, w.bankIdx); g.computeVertexNormals(); const m = new THREE.Mesh(g, this.bank); m.position.y = dy; m.receiveShadow = true; t.group.add(m); }
  }
  /** Draw a tile's ground once into its own small texture, and keep the shapes for the moving close-ups. */
  flatten(t, out, px) {
    const mk = (a, order) => { if (!a?.idx.length) return null; const m = new THREE.Mesh(geo({ position: [a.pos, 2], aCol: [a.col, 4, true] }, a.idx), flatMat); m.position.set(t.x, 0, t.z); m.renderOrder = order; m.frustumCulled = false; m.updateMatrixWorld(); return m; };
    t.flat = [mk(out.areas, 0), mk(out.pave, 1)].filter(Boolean); t.tex = new THREE.WebGLRenderTarget(px, px, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, samples: 4 }); t.tex.texture.anisotropy = 8;
    const s = new THREE.Scene(); if (t.flat.length) s.add(...t.flat); const c = new THREE.OrthographicCamera(t.S / 2, -t.S / 2, t.S / 2, -t.S / 2, 0, 200); this.shoot(s, c, t.x + t.S / 2, t.z + t.S / 2, t.tex); if (px === 1024) { if (t.flat.length) this.flat.add(...t.flat); } else for (const m of t.flat) m.geometry.dispose();
  }
  shoot(scene, cam, x, z, rt) { // left and right are swapped in these cameras, so texture u, v follow world x, z
    const r = this.renderer, old = r.getRenderTarget(), cc = r.getClearColor(new THREE.Color()), ca = r.getClearAlpha(), tm = r.toneMapping; cam.up.set(0, 0, 1); cam.position.set(x, 100, z); cam.lookAt(x, 0, z); cam.updateMatrixWorld();r.toneMapping = THREE.NoToneMapping; r.setRenderTarget(rt); r.setClearColor(new THREE.Color().setRGB(...(scene === this.lightScene ? [0, 0, 0] : this.base), THREE.LinearSRGBColorSpace), scene === this.lightScene ? 1 : 128 / 255); r.clear(); r.render(scene, cam); r.setRenderTarget(old); r.setClearColor(cc, ca); r.toneMapping = tm;
  }
  updateClips(pos) {
    for (const [c, u] of [[this.near, U.uNearR], [this.mid, U.uMidR]]) if (Math.abs(pos.x - c.x) > c.step || Math.abs(pos.z - c.z) > c.step) { const px = c.size / c.rt.width; c.x = Math.round(pos.x / px) * px; c.z = Math.round(pos.z / px) * px; this.shoot(this.flat, c.cam, c.x, c.z, c.rt); u.value.set(c.x - c.size / 2, c.z - c.size / 2, c.size); break; } // at most one a frame
  }
  /** `list` holds [x, z, radius, heading, r, g, b, beam] rows for this frame's lights. */
  updateLights(pos, n) { this.poolMesh.geometry.instanceCount = n; this.poolBuf.needsUpdate = true; this.shoot(this.lightScene, this.lightCam, pos.x, pos.z, this.lightRT); U.uLightR.value.set(pos.x - 210, pos.z - 210, 420); }
  async photo(tx, ty, z, dz, done) {
    const n = 2 ** dz, c = document.createElement('canvas'); c.width = c.height = 256 * n; const g = c.getContext('2d'); let ok = 0;
    await Promise.all(Array.from({ length: n * n }, async (_, i) => { try { const r = await fetch(`${PHOTO}/${z + dz}/${ty * n + ((i / n) | 0)}/${tx * n + (i % n)}`); if (!r.ok) return; const b = await createImageBitmap(await r.blob()); g.drawImage(b, (i % n) * 256, ((i / n) | 0) * 256); ok++; } catch { /* the drawn ground stays */ } }));
    if (ok < n * n) return; const image = await createImageBitmap(c); await this.turn(); const t = new THREE.Texture(image); t.needsUpdate = true; t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; done(t);
  }
  drop(k) { const t = this.tiles.get(k); this.tiles.delete(k); if (!t) return; this.offTile?.(t); this.scene.remove(t.group); t.group.traverse((o) => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); if (o.userData.own) { o.material.map.dispose(); o.material.dispose(); } }); t.flat?.forEach((m) => { this.flat.remove(m); m.geometry.dispose(); }); t.tex?.dispose(); t.photo?.dispose(); t.ground?.dispose(); t.wall?.dispose(); t.swapWall?.dispose(); }
  dropFar(k) { const t = this.far.get(k); this.far.delete(k); if (!t) return; this.scene.remove(t.group); t.group.traverse((o) => o.geometry?.dispose()); t.tex?.dispose(); t.photo?.dispose(); t.ground?.dispose(); }

  // --- questions
  tileAt(x, z) { const f = this.frame, t = this.tiles.get(`${Math.floor(f.ox + x / f.S)}/${Math.floor(f.oy + z / f.S)}`); return t?.ready ? t : null; }
  height(x, z) { const t = this.tileAt(x, z); return t ? t.H(x - t.x, z - t.z) : this.lastH || 0; }
  /** Walkable height: ground, or a bridge or pier within reach of `y`. */
  floor(x, z, y = Infinity) {
    const t = this.tileAt(x, z); if (!t) return this.lastH || 0; const lx = x - t.x, lz = z - t.z; let h = t.H(lx, lz);
    for (const d of t.deckList) { if (!d.box) d.box = boxOf(d); const b = d.box; if (lx < b[0] || lz < b[1] || lx > b[2] || lz > b[3]) continue; let dy = null; if (d.ring) { if (inRing(lx, lz, d.ring)) dy = d.y; } else { const p = d.path; for (let i = 3; i < p.length; i += 3) { const ax = p[i - 3], az = p[i - 1], dx = p[i] - ax, dz = p[i + 2] - az, L = dx * dx + dz * dz || 1, u = Math.max(0, Math.min(1, ((lx - ax) * dx + (lz - az) * dz) / L)); if ((lx - ax - dx * u) ** 2 + (lz - az - dz * u) ** 2 < d.w * d.w) { dy = p[i - 2] + (p[i + 1] - p[i - 2]) * u; break; } } } if (dy != null && dy < y + 1.4 && dy > h) h = dy; }
    return (this.lastH = h);
  }
  waterAt(x, z) { const t = this.tileAt(x, z); if (!t) return null; const lx = x - t.x, lz = z - t.z; for (const w of t.waters) if (inRing(lx, lz, w.rings[0]) && !w.rings.slice(1).some((r) => inRing(lx, lz, r))) return w.level; return null; }
  indexSolids(t, solids) { t.solid = new Map(); const C = 24; for (const s of solids) { const [a, b, c, d] = ringBox(s.ring); for (let i = Math.floor(a / C); i <= Math.floor(c / C); i++) for (let j = Math.floor(b / C); j <= Math.floor(d / C); j++) { const k = i * 1000 + j; (t.solid.get(k) || t.solid.set(k, []).get(k)).push(s); } } }
  /** Pushes a circle out of walls. Returns the corrected point and whether it hit. */
  collide(x, z, r, y = 0) {
    let hit = null; const f = this.frame;
    for (const [ox, oz] of [[-r, -r], [r, -r], [-r, r], [r, r]]) { const t = this.tileAt(x + ox, z + oz); if (!t || t === this._ct) continue; let lx = x - t.x, lz = z - t.z; const list = new Set(); for (const [a, b] of [[-r, -r], [r, -r], [-r, r], [r, r], [0, 0]]) for (const s of t.solid.get(Math.floor((lx + a) / 24) * 1000 + Math.floor((lz + b) / 24)) || []) list.add(s);
      for (const s of list) { if (y > s.top + 0.3 || (s.wheels && r < 0.6)) continue; const p = s.ring, inn = inRing(lx, lz, p); let bd = Infinity, bx = 0, bz = 0; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { const dx = p[i] - p[j], dz = p[i + 1] - p[j + 1], u = Math.max(0, Math.min(1, ((lx - p[j]) * dx + (lz - p[j + 1]) * dz) / (dx * dx + dz * dz || 1))), qx = p[j] + dx * u, qz = p[j + 1] + dz * u, d = (lx - qx) ** 2 + (lz - qz) ** 2; if (d < bd) { bd = d; bx = qx; bz = qz; } } const d = Math.sqrt(bd); if (!inn && d >= r) continue; let nx = (lx - bx) / (d || 1), nz = (lz - bz) / (d || 1); if (inn) { nx = -nx; nz = -nz; } lx = bx + nx * (r + 0.01); lz = bz + nz * (r + 0.01); hit = { nx, nz }; }
      x = lx + t.x; z = lz + t.z; }
    return { x, z, hit };
  }
  blocked(x, z, y) { const t = this.tileAt(x, z); if (!t) return false; const lx = x - t.x, lz = z - t.z; return (t.solid.get(Math.floor(lx / 24) * 1000 + Math.floor(lz / 24)) || []).some((s) => !s.wheels && y < s.top && inRing(lx, lz, s.ring)); }
  nearestStreet(x, z, reach = 60, test = (e) => e.name && !/service|alley/.test(e.cls)) {
    let best = null, bd = reach; const t = this.tileAt(x, z); if (!t) return null; const lx = x - t.x, lz = z - t.z;
    for (const e of t.edges) { if (!test(e)) continue; if (!e.box) e.box = ringBox(e.pts); const b = e.box; if (lx < b[0] - bd || lz < b[1] - bd || lx > b[2] + bd || lz > b[3] + bd) continue; const p = e.pts; for (let i = 2; i < p.length; i += 2) { const dx = p[i] - p[i - 2], dz = p[i + 1] - p[i - 1], u = Math.max(0, Math.min(1, ((lx - p[i - 2]) * dx + (lz - p[i - 1]) * dz) / (dx * dx + dz * dz || 1))), d = Math.hypot(lx - p[i - 2] - dx * u, lz - p[i - 1] - dz * u); if (d < bd) { const l = Math.hypot(dx, dz) || 1; bd = d; best = { e, d, x: p[i - 2] + dx * u + t.x, z: p[i - 1] + dz * u + t.z, dx: dx / l, dz: dz / l }; } } }
    return best;
  }
}
export function ringBox(r) { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (let i = 0; i < r.length; i += 2) { a = Math.min(a, r[i]); c = Math.max(c, r[i]); b = Math.min(b, r[i + 1]); d = Math.max(d, r[i + 1]); } return [a, b, c, d]; }
function boxOf(d) { if (d.ring) return ringBox(d.ring); const p = []; for (let i = 0; i < d.path.length; i += 3) p.push(d.path[i], d.path[i + 2]); const b = ringBox(p); return [b[0] - d.w, b[1] - d.w, b[2] + d.w, b[3] + d.w]; }
export function inRing(x, z, p) { let c = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if (p[i + 1] > z !== p[j + 1] > z && x < ((p[j] - p[i]) * (z - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) c = !c; return c; }
