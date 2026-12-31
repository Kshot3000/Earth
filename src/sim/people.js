// People: one smooth body mesh, posed on the graphics card so a crowd stays cheap.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { patch, U } from '../render/shared.js';

// bone: 0 torso 1 head 2/3 upper arm L/R 4/5 forearm 6/7 thigh 8/9 shin+foot; part: 0 skin 1 top 2 trousers 3 shoes 4 hair 5 eyes
function tube(rows, bone, part, m = 14, power = 2) { // rows: [x, y, z, rx, rz]
  const p = [], n = [], ix = [], b = [], c = []; rows.forEach(([x, y, z, rx, rz], i) => { for (let k = 0; k <= m; k++) { const a = (k / m) * Math.PI * 2, s = Math.sin(a), q = Math.cos(a), e = 2 / power; p.push(x + Math.sign(q) * Math.abs(q) ** e * rx, y, z + Math.sign(s) * Math.abs(s) ** e * rz); b.push(bone); c.push(part); if (i && k) { const o = (i - 1) * (m + 1) + k; ix.push(o - 1, o, o + m, o, o + m + 1, o + m); } } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aBone', new THREE.Float32BufferAttribute(b, 1)); g.setAttribute('aPart', new THREE.Float32BufferAttribute(c, 1)); g.setIndex(ix); g.computeVertexNormals();
  const N = g.attributes.normal, w = m + 1; for (let i = 0; i < rows.length; i++) { const a = i * w, z = a + m, v = new THREE.Vector3().fromBufferAttribute(N, a).add(new THREE.Vector3().fromBufferAttribute(N, z)).normalize(); N.setXYZ(a, v.x, v.y, v.z); N.setXYZ(z, v.x, v.y, v.z); } return g;
}
function ball(x, y, z, rx, ry, rz, bone, part, cut) { const g = new THREE.SphereGeometry(1, 16, 12, 0, Math.PI * 2, 0, cut || Math.PI).scale(rx, ry, rz).translate(x, y, z); g.deleteAttribute('uv'); const n = g.attributes.position.count; g.setAttribute('aBone', new THREE.Float32BufferAttribute(new Array(n).fill(bone), 1)); g.setAttribute('aPart', new THREE.Float32BufferAttribute(new Array(n).fill(part), 1)); return g; }
function body() {
  const g = [];
  g.push(ball(0, 1.475, -0.075, 0.105, 0.055, 0.06, 0, 1)); g.push(tube([[0, 1.44, 0, 0.1, 0.085], [0, 1.49, 0.004, 0.082, 0.078], [0, 1.535, 0.004, 0.076, 0.074], [0, 1.53, 0.004, 0.066, 0.064]], 0, 1, 16)); // hood and collar
  g.push(tube([[0, 0.815, 0, 0.186, 0.146], [0, 0.83, 0, 0.194, 0.152], [0, 0.93, 0, 0.187, 0.142], [0, 1.0, 0, 0.178, 0.128], [0, 1.1, 0, 0.155, 0.11], [0, 1.22, 0.005, 0.17, 0.118], [0, 1.33, 0.005, 0.186, 0.122], [0, 1.41, 0, 0.182, 0.108], [0, 1.455, -0.005, 0.15, 0.088], [0, 1.485, -0.005, 0.1, 0.07], [0, 1.5, -0.005, 0.065, 0.06]], 0, 1, 18, 2.5)); g.push(tube([[0, 0.86, 0, 0.15, 0.11], [0, 0.95, 0, 0.162, 0.113], [0, 0.99, 0, 0.16, 0.11]], 0, 2, 16, 2.4));
  g.push(tube([[0, 1.46, -0.005, 0.056, 0.056], [0, 1.52, 0, 0.052, 0.054], [0, 1.57, 0.008, 0.054, 0.058]], 1, 0)); // neck, then a head with chin and jaw
  g.push(tube([[0, 1.535, 0.045, 0.012, 0.02], [0, 1.55, 0.034, 0.04, 0.05], [0, 1.58, 0.018, 0.06, 0.076], [0, 1.63, 0.008, 0.07, 0.09], [0, 1.68, 0.002, 0.075, 0.096], [0, 1.73, -0.004, 0.073, 0.092], [0, 1.765, -0.008, 0.056, 0.07], [0, 1.785, -0.01, 0.01, 0.015]], 1, 0, 18));
  g.push(ball(0, 1.705, -0.016, 0.083, 0.092, 0.098, 1, 4, 1.75)); g.push(tube([[0, 1.6, -0.052, 0.056, 0.046], [0, 1.64, -0.046, 0.072, 0.06], [0, 1.69, -0.036, 0.082, 0.074], [0, 1.735, -0.026, 0.082, 0.086]], 1, 4, 18)); g.push(ball(0, 1.645, 0.1, 0.011, 0.022, 0.017, 1, 0)); for (const s of [-1, 1]) { g.push(ball(s * 0.029, 1.674, 0.083, 0.012, 0.007, 0.008, 1, 5)); g.push(ball(s * 0.077, 1.655, 0, 0.01, 0.026, 0.017, 1, 0)); }
  for (const s of [1, -1]) { const L = s > 0 ? 0 : 1, x = s * 0.205; g.push(ball(s * 0.172, 1.408, 0, 0.056, 0.052, 0.06, 2 + L, 1)); g.push(tube([[s * 0.18, 1.42, 0, 0.044, 0.05], [s * 0.196, 1.36, 0, 0.05, 0.055], [s * 0.225, 1.2, 0, 0.046, 0.05], [s * 0.232, 1.13, 0, 0.044, 0.046]], 2 + L, 1)); g.push(tube([[s * 0.232, 1.15, 0, 0.044, 0.046], [s * 0.238, 1.03, 0.005, 0.04, 0.043], [s * 0.242, 0.89, 0.01, 0.034, 0.038]], 4 + L, 1)); g.push(tube([[s * 0.242, 0.9, 0.01, 0.024, 0.03], [s * 0.243, 0.85, 0.014, 0.022, 0.042], [s * 0.24, 0.8, 0.018, 0.018, 0.04], [s * 0.235, 0.745, 0.02, 0.01, 0.018]], 4 + L, 0, 10));
    const h = s * 0.088; g.push(tube([[h, 0.93, 0, 0.082, 0.1], [h, 0.8, 0, 0.082, 0.092], [h, 0.62, 0, 0.066, 0.074], [h, 0.49, 0.004, 0.056, 0.064]], 6 + L, 2)); g.push(tube([[h, 0.52, 0.004, 0.056, 0.064], [h, 0.36, -0.006, 0.054, 0.062], [h, 0.2, -0.004, 0.047, 0.052], [h, 0.07, 0, 0.048, 0.056]], 8 + L, 2)); g.push(tube([[h, 0.0, 0.05, 0.043, 0.125], [h, 0.025, 0.05, 0.046, 0.13], [h, 0.055, 0.035, 0.043, 0.11], [h, 0.1, 0.0, 0.038, 0.05]], 8 + L, 3, 14, 2.6)); }
  return mergeGeometries(g);
}
const SKIN = ['#f0cdb4', '#e0ac88', '#bd8a6c', '#93664e', '#674738', '#432f27'], HAIR = ['#1a1512', '#33241a', '#5b3d26', '#8a6a44', '#8f8a84', '#3b2f2a'], TOP = ['#2b3a4d', '#5a1f24', '#2f4a3a', '#3b3b3f', '#7a7468', '#8a4b2a', '#1e1f22', '#51607a', '#a09a8c', '#6b2f4a'], LEG = ['#1f2530', '#2c3340', '#3a3630', '#17181a', '#4b4a48', '#39465a'];
// the plainer two turn up more often
const KINDS = ['man', 'man', 'woman', 'woman', 'woman', 'man_2', 'woman_2', 'woman_2', 'man_3', 'man_4'], COAT = /_2$/; // long coats need short steps
export function look(r) { const p = (a) => a[Math.floor(r() * a.length)]; return { skin: p(SKIN), hair: p(HAIR), top: p(TOP), leg: p(LEG), h: 0.92 + r() * 0.1, kind: p(KINDS) }; }

/** The body material and the one for its shadow. `detailed` people bring their own face and zip. */
function materials(detailed) {
  const mat = patch(new THREE.MeshStandardMaterial({ roughness: 0.82 }), detailed ? 'people-model' : 'people', {
    vertHead: 'attribute float aBone,aPart; attribute vec4 iPose; attribute vec3 iSkin,iHair,iTop,iLeg; varying vec3 vCol; varying float vPart; varying vec3 vB; varying float vPuff; mat3 rx(float a){float s=sin(a),c=cos(a);return mat3(1.,0.,0.,0.,c,s,0.,-s,c);} mat3 rz(float a){float s=sin(a),c=cos(a);return mat3(c,s,0.,-s,c,0.,0.,0.,1.);}', fragHead: 'varying vec3 vCol; varying float vPart; varying vec3 vB; varying float vPuff;',
    color: 'diffuseColor.rgb=vCol; if(vPart>.5&&vPart<1.5){ float d=1.-smoothstep(6.,22.,distance(vW,uCam)); vec4 f=texture2D(uNoise,vB.xy*vec2(1.1,.7)+vB.z*.8); cBump+=vec3(f.b-.5,f.g-.5,f.b-.5)*.7*d; if(vPuff>.5){ float r=fract(vB.y/.085), s=1.-smoothstep(0.,.1,min(r,1.-r)); cBump.y+=(r-.5)*.9*d; diffuseColor.rgb*=1.-.45*s*d; cRough=.45; } else diffuseColor.rgb*=.92+.16*step(.5,fract((vB.x+vB.y)*110.))*d; } else if(vPart>1.5&&vPart<2.5){ vec4 f=texture2D(uNoise,vB.xy*vec2(1.6,.9)+vB.z); cBump+=vec3(f.b-.5,f.a-.5,f.b-.5)*.6; } else if(vPart>3.5&&vPart<4.5){ float h=texture2D(uNoise,vec2(atan(vB.x,vB.z+.02)*1.9,vB.y*.6)).b; diffuseColor.rgb*=.8+.4*h; cRough=.6; } if(vPart>.5&&vPart<1.5){ '
      + (detailed ? '' : 'float zip=1.-smoothstep(.002,.006,abs(vB.x)); if(vB.z>0.)diffuseColor.rgb*=1.-.5*zip;')
      + ' diffuseColor.rgb*=1.-.3*smoothstep(.0,.012,.95-vB.y); } if(vPart>.5&&vPart<2.5)diffuseColor.rgb*=.86+.3*texture2D(uNoise,vB.xy*1.7+vB.z).b; if(vPart>4.5)cRough=.2; '
      + (detailed ? '' : 'if(vPart<.5&&vB.y>1.5){ float lip=(1.-smoothstep(.002,.006,abs(vB.y-1.6)))*(1.-smoothstep(.018,.026,abs(vB.x)))*step(.05,vB.z); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.72,.42,.42),lip); float br=(1.-smoothstep(.003,.006,abs(vB.y-1.695)))*(1.-smoothstep(.016,.024,abs(abs(vB.x)-.031)))*step(.05,vB.z); diffuseColor.rgb*=1.-.6*br; }')
      + '',
  });
  const pose = POSE, base = mat.onBeforeCompile; mat.onBeforeCompile = (s) => { base(s);
    s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', `${pose}${PAINT}\n vec3 objectNormal=nn;`).replace('#include <begin_vertex>', 'vec3 transformed=q;'); };
  const HEAD = 'attribute float aBone; attribute vec4 iPose; uniform float uTime; mat3 rx(float a){float s=sin(a),c=cos(a);return mat3(1.,0.,0.,0.,c,s,0.,-s,c);} mat3 rz(float a){float s=sin(a),c=cos(a);return mat3(c,s,0.,-s,c,0.,0.,0.,1.);}', depth = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide });
  depth.onBeforeCompile = (s) => { s.uniforms.uTime = U.uTime; s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${HEAD}`).replace('#include <begin_vertex>', `${POSE.replaceAll('normal', 'vec3(0.)')}\n vec3 transformed=q;`); };
  return { mat, depth };
}

const BONE = { body: 0, head: 1, upper_arm_L: 2, upper_arm_R: 3, forearm_L: 4, forearm_R: 5, thigh_L: 6, thigh_R: 7, shin_L: 8, shin_R: 9 }, PART = { skin: 0, jacket: 1, trousers: 2, shoes: 3, hair: 4, trim: 5, white: 6 };
/** A delivered person as one mesh: the joint comes from the node's name, the colour from the material's. */
export function personGeometry(scene) {
  scene.updateMatrixWorld(true); const list = [];
  scene.traverse((o) => {
    if (!o.isMesh) return; let n = o; while (n && !(n.name in BONE)) n = n.parent; const g = o.geometry.clone().applyMatrix4(o.matrixWorld), c = g.attributes.position.count;
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    g.setAttribute('aBone', new THREE.Float32BufferAttribute(new Array(c).fill(n ? BONE[n.name] : 0), 1)); g.setAttribute('aPart', new THREE.Float32BufferAttribute(new Array(c).fill(PART[String(o.material.name).replace(/\.\d+$/, '')] ?? 5), 1)); list.push(g.index ? g : g.setIndex([...Array(c).keys()]));
  });
  return mergeGeometries(list);
}

const FAR = 22; // from here on the light copy does
export class Crowd {
  /** `people` holds one entry per name in KINDS, each { near, far } geometry; without them everyone gets the built-in body. */
  constructor(scene, people = {}, max = 90) {
    this.max = max; this.sets = {}; const make = (g, { mat, depth }) => {
      const a = {}; for (const [k, n] of [['iPose', 4], ['iSkin', 3], ['iHair', 3], ['iTop', 3], ['iLeg', 3]]) { const at = new THREE.InstancedBufferAttribute(new Float32Array(max * n), n); at.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, at); a[k] = at; }
      const mesh = new THREE.InstancedMesh(g, mat, max); mesh.customDepthMaterial = depth; mesh.castShadow = true; mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.count = 0; scene.add(mesh); return { mesh, a, n: 0 };
    };
    const fine = materials(true); for (const k of new Set(KINDS)) if (people[k]) this.sets[k] = { near: make(people[k].near, fine), far: make(people[k].far, fine) };
    if (!this.sets.man || !this.sets.woman) { const s = make(body(), materials(false)); for (const k of ['man', 'woman']) this.sets[k] ||= { near: s, far: s }; }
    for (const k of new Set(KINDS)) this.sets[k] ||= this.sets[/^w/.test(k) ? 'woman' : 'man'];
    this.all = [...new Set(Object.values(this.sets).flatMap((s) => [s.near, s.far]))]; this.c = new THREE.Color(); this.M = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.v = new THREE.Vector3(); this.s = new THREE.Vector3();
  }
  begin(cam) { this.cam = cam; for (const s of this.all) s.n = 0; }
  add(x, y, z, heading, L, phase, stride, action = 0, lean = 0) {
    const woman = /^w/.test(L.kind || ''), coat = COAT.test(L.kind || ''), kind = this.sets[coat && (stride > 1 || action > 1) ? (woman ? 'woman' : 'man') : L.kind || 'man'], s = Math.hypot(x - this.cam.x, y - this.cam.y, z - this.cam.z) > FAR ? kind.far : kind.near, i = s.n; if (i >= this.max) return; s.n++;
    this.M.compose(this.v.set(x, y, z), this.q.setFromAxisAngle(UP, heading), this.s.setScalar(L.h * (woman ? 0.95 : 1))); s.mesh.setMatrixAt(i, this.M); s.a.iPose.setXYZW(i, phase, coat ? Math.min(stride, 0.6) : stride, action, lean);
    for (const [k, c] of [['iSkin', L.skin], ['iHair', L.hair], ['iTop', L.top], ['iLeg', L.leg]]) { this.c.set(c); s.a[k].setXYZ(i, this.c.r, this.c.g, this.c.b); }
  }
  end() { for (const { mesh, a, n } of this.all) { mesh.count = n; mesh.visible = n > 0; mesh.instanceMatrix.needsUpdate = true; for (const k of Object.values(a)) k.needsUpdate = true; } }
}
const UP = new THREE.Vector3(0, 1, 0);
// limb poses, shared by the visible body and its shadow
const POSE = `float ph=iPose.x, st=iPose.y, act=iPose.z; float side=mod(aBone,2.)<.5?1.:-1.; float sw=sin(ph)*side; vec3 q=position, nn=normal; float run=max(0.,st-1.); mat3 R=mat3(1.);
       float thigh=-sw*(.42*min(st,1.)+.32*run), shin=max(0.,sin(ph*1.+(side>0.?-1.1:2.04)))*(.75*min(st,1.)+.75*run)+.03; float arm=sw*(.36*min(st,1.)+.45*run), elbow=-(.18+.12*min(st,1.)+1.2*run);
       if(act>1.5){ thigh=-1.45; shin=1.35; arm=-.95; elbow=-.35; } if(act>2.5){ float c=ph+(side>0.?0.:3.1416); thigh=-.95+.38*sin(c); shin=1.15-.42*sin(c+.7); arm=-1.05; elbow=-.15; }
       if(aBone>7.5){ vec3 k=vec3(0.,.5,0.); R=rx(shin); q=R*(q-k)+k; nn=R*nn; } if(aBone>5.5){ vec3 k=vec3(0.,.92,0.); R=rx(thigh); q=R*(q-k)+k; nn=R*nn; }
       else if(aBone>1.5){ float up=0.; if(act>.5&&act<1.5&&side<0.){ up=1.; arm=-.15; elbow=0.; } if(aBone>3.5){ vec3 k=vec3(side*.232,1.14,0.); R=up>.5?rz(.35*sin(uTime*9.)-1.15):rx(elbow); q=R*(q-k)+k; nn=R*nn; } vec3 k=vec3(side*.19,1.42,0.); R=rx(arm)*rz(up>.5?-1.75:side*(-.03+.08*run)); q=R*(q-k)+k; q.x+=.03*up; nn=R*nn; }
       float bend=iPose.w+.16*run; if(act>2.5)bend+=.5; if(aBone<5.5){ vec3 k=vec3(0.,.93,0.); R=rx(bend); q=R*(q-k)+k; nn=R*nn; if(aBone>.5&&aBone<1.5){ k=R*(vec3(0.,1.5,0.)-k)+k; mat3 H=rx(-bend*.8); q=H*(q-k)+k; nn=H*nn; } }
       q.y+=abs(cos(ph))*(.03*min(st,1.)+.05*run)-.012*st;`;
const PAINT = ' vPuff=step(.5,fract(dot(iTop,vec3(37.7,91.3,53.1)))); vB=position; vPart=aPart; vCol=aPart<.5?iSkin:aPart<1.5?iTop:aPart<2.5?iLeg:aPart<3.5?iLeg*.35+.012:aPart<4.5?iHair:aPart<5.5?vec3(.02):vec3(.62,.61,.59);';
