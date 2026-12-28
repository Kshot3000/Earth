// Uniforms and shader code shared by the ground, buildings, trees, cars and people.
import * as THREE from 'three';

function noiseTexture(n = 256) { // four independent tiling noises, coarse to fine
  const d = new Uint8Array(n * n * 4), seedRand = ((a) => () => ((a = (a * 16807) % 2147483647) / 2147483647))(7);
  for (let ch = 0; ch < 4; ch++) {
    const acc = new Float32Array(n * n); let amp = 1, tot = 0;
    for (let g = [4, 8, 32, 128][ch]; g <= n && amp > 0.1; g *= 2) {
      const lat = new Float32Array(g * g).map(seedRand);
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const fx = (x / n) * g, fy = (y / n) * g, i = fx | 0, j = fy | 0; let u = fx - i, v = fy - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const a = lat[j * g + i], b = lat[j * g + ((i + 1) % g)], c = lat[((j + 1) % g) * g + i], e = lat[((j + 1) % g) * g + ((i + 1) % g)]; acc[y * n + x] += amp * (a + (b - a) * u + (c - a) * v + (a - b - c + e) * u * v); }
      tot += amp; amp *= 0.55;
    }
    let lo = 9, hi = -9; for (const v of acc) { lo = Math.min(lo, v); hi = Math.max(hi, v); } for (let i = 0; i < n * n; i++) d[i * 4 + ch] = ((acc[i] - lo) / (hi - lo)) * 255;
  }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
const black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1); black.needsUpdate = true;
const v = (value) => ({ value });
const flatLayer = () => { const t = new THREE.DataArrayTexture(new Uint8Array([128, 128, 128, 255]), 1, 1, 1); t.needsUpdate = true; return t; };
export const U = {
  uTexA: v(flatLayer()), uTexB: v(flatLayer()), uTexOn: v(0),
  uTime: v(0), uNoise: v(noiseTexture()), uNear: v(black), uNearR: v(new THREE.Vector3(0, 0, 1)), uMid: v(black), uMidR: v(new THREE.Vector3(0, 0, 1)),
  uLight: v(black), uLightR: v(new THREE.Vector3(0, 0, 1)), uLightY: v(0), uWet: v(0), uSnow: v(0), uWinter: v(0), uNight: v(0), uLate: v(0), uWind: v(new THREE.Vector2(1, 0)), uCam: v(new THREE.Vector3()), uDetail: v(new THREE.Vector4(1e9, 1e9, -1e9, -1e9)),
};
export const blackTexture = black;

export const COMMON = /* glsl */ `
uniform float uTime,uWet,uSnow,uWinter,uNight,uLate,uLightY; uniform sampler2D uNoise,uNear,uMid,uLight; uniform vec3 uNearR,uMidR,uLightR,uCam; uniform vec2 uWind;
uniform highp sampler2DArray uTexA,uTexB; uniform float uTexOn;
#define ASPHALT 0.
#define CONCRETE 1.
#define GRASS 2.
#define BRICK 3.
#define SHINGLE 4.
#define PLASTER 5.
#define SAND 7.
// photo detail: a colour to multiply by, averaging 1, and a surface tilt (x along u, y toward the top of the picture)
vec3 photoC(vec2 q,float l){ return mix(vec3(1.),pow(texture(uTexA,vec3(q,l)).rgb*2.,vec3(2.2)),uTexOn); }
vec3 photoN(vec2 q,float l){ vec3 t=texture(uTexB,vec3(q,l)).rgb; return vec3((t.rg*2.-1.)*uTexOn,mix(.8,t.b,uTexOn)); }
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec3 toLin(vec3 c){return pow(c,vec3(2.2));}
vec3 lampLight(vec3 w){ vec2 q=(w.xz-uLightR.xy)/uLightR.z; if(q.x<0.||q.y<0.||q.x>1.||q.y>1.)return vec3(0.); return texture2D(uLight,q).rgb*4.*exp(-max(0.,w.y-uLightY-1.)*.16); }
`;

/** Patch a standard material: adds world position, the shared uniforms and custom code. */
export function patch(mat, key, { vertHead = '', vert = '', fragHead = '', color = '', rough = '', normal = '', emissive = '', calm = false, uniforms = {} } = {}) {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vW; uniform float uTime; uniform vec3 uCam; uniform vec2 uWind;\n${vertHead}`)
      .replace('#include <project_vertex>', `${vert}\n#include <project_vertex>\n vec4 wp_=vec4(transformed,1.);\n#ifdef USE_INSTANCING\n wp_=instanceMatrix*wp_;\n#endif\n vW=(modelMatrix*wp_).xyz;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW;\n${COMMON}\n${fragHead}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n float cRough=roughness; float cMetal=metalness; vec3 cEmis=vec3(0.); vec3 cBump=vec3(0.);\n${color}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n roughnessFactor=cRough; ${rough}`)
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor=cMetal;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n normal=normalize(normal+(viewMatrix*vec4(cBump,0.)).xyz); ${normal}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n totalEmissiveRadiance+=cEmis+diffuseColor.rgb*lampLight(vW); ${emissive}`)
      .replace('#include <opaque_fragment>', `${calm ? 'float hi_=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b)); if(hi_>1.)outgoingLight*=(1.+(hi_-1.)/(1.+(hi_-1.)*.8))/hi_;' : ''} // a low sun on polished paint must not bloom over the whole car\n#include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => key; return mat;
}
