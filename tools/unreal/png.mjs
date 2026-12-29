// Just enough PNG for this exporter: reads 8-bit RGB or RGBA height tiles, writes RGBA pictures.
import zlib from 'node:zlib';

export function readPng(buf) {
  let at = 8, w, h, ch; const parts = [];
  while (at < buf.length) {
    const n = buf.readUInt32BE(at), type = buf.toString('latin1', at + 4, at + 8), d = buf.subarray(at + 8, at + 8 + n); at += n + 12;
    if (type === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); if (d[8] !== 8 || ![2, 6].includes(d[9]) || d[12]) throw new Error('unsupported PNG'); ch = d[9] === 2 ? 3 : 4; }
    if (type === 'IDAT') parts.push(d);
  }
  const raw = zlib.inflateSync(Buffer.concat(parts)), row = w * ch, px = Buffer.alloc(row * h), out = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (row + 1)];
    for (let i = 0; i < row; i++) {
      const a = i >= ch ? px[y * row + i - ch] : 0, b = y ? px[(y - 1) * row + i] : 0, c = y && i >= ch ? px[(y - 1) * row + i - ch] : 0;
      const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
      px[y * row + i] = raw[y * (row + 1) + 1 + i] + [0, a, b, (a + b) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? b : c][f];
    }
  }
  for (let i = 0; i < w * h; i++) { for (let k = 0; k < 3; k++) out[i * 4 + k] = px[i * ch + k]; out[i * 4 + 3] = ch === 4 ? px[i * ch + 3] : 255; }
  return { width: w, height: h, data: out };
}

const CRC = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc = (b) => { let c = 0xffffffff; for (const v of b) c = CRC[(c ^ v) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (type, d) => { const b = Buffer.alloc(d.length + 12); b.writeUInt32BE(d.length, 0); b.write(type, 4, 'latin1'); d.copy(b, 8); b.writeUInt32BE(crc(b.subarray(4, 8 + d.length)), 8 + d.length); return b; };

export function writePng(w, h, px, ch = 3) {
  const raw = Buffer.alloc((w * ch + 1) * h), head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = ch === 4 ? 6 : ch === 3 ? 2 : 0;
  for (let y = 0; y < h; y++) { const o = y * (w * ch + 1); raw[o] = y ? 2 : 0; for (let i = 0; i < w * ch; i++) raw[o + 1 + i] = px[y * w * ch + i] - (y ? px[(y - 1) * w * ch + i] : 0); }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw, { level: 6 })), chunk('IEND', Buffer.alloc(0))]);
}
