// Writes meshes as one binary glTF file. Positions are metres, x east, y up, z south, like the game.
const GL = { f32: 5126, u8: 5121, u32: 5125 };

/** meshes: [{ name, material, pos, nor, uvs: [Float32Array], col: Uint8Array RGBA, idx }] */
export function glb(meshes) {
  const views = [], acc = [], parts = [], mats = []; let size = 0;
  const put = (arr, type, comp, target, extra = {}) => {
    const b = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength), pad = (4 - (b.length % 4)) % 4, n = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[type];
    views.push({ buffer: 0, byteOffset: size, byteLength: b.length, target }); parts.push(b, Buffer.alloc(pad)); size += b.length + pad;
    acc.push({ bufferView: views.length - 1, componentType: comp, count: arr.length / n, type, ...extra }); return acc.length - 1;
  };
  const out = meshes.map((m) => {
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]; for (let i = 0; i < m.pos.length; i++) { const k = i % 3; lo[k] = Math.min(lo[k], m.pos[i]); hi[k] = Math.max(hi[k], m.pos[i]); }
    const at = { POSITION: put(m.pos, 'VEC3', GL.f32, 34962, { min: lo, max: hi }), NORMAL: put(m.nor, 'VEC3', GL.f32, 34962) };
    (m.uvs || []).forEach((u, i) => { at[`TEXCOORD_${i}`] = put(u, 'VEC2', GL.f32, 34962); });
    if (m.col) at.COLOR_0 = put(m.col, 'VEC4', GL.u8, 34962, { normalized: true });
    let mat = mats.indexOf(m.material); if (mat < 0) mat = mats.push(m.material) - 1;
    return { name: m.name, primitives: [{ attributes: at, indices: put(m.idx, 'SCALAR', GL.u32, 34963), material: mat }] };
  });
  const json = { asset: { version: '2.0', generator: 'Earth Unreal exporter' }, scene: 0, scenes: [{ nodes: out.map((_, i) => i) }], nodes: out.map((m, i) => ({ name: m.name, mesh: i })), meshes: out, materials: mats.map((name) => ({ name, doubleSided: true })), accessors: acc, bufferViews: views, buffers: [{ byteLength: size }] };
  let text = Buffer.from(JSON.stringify(json)); text = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, 32)]);
  const head = Buffer.alloc(20), bin = Buffer.alloc(8); head.write('glTF', 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(28 + text.length + size, 8); head.writeUInt32LE(text.length, 12); head.write('JSON', 16); bin.writeUInt32LE(size, 0); bin.write('BIN\0', 4);
  return Buffer.concat([head, text, bin, ...parts]);
}
