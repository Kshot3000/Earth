// Sky dome, sun, moon, stars and clouds, coloured from the real sun height and cloud cover.
import * as THREE from 'three';
import { U } from './shared.js';

const K = [ // sun elevation in degrees: zenith, horizon, sun colour, sun strength, sky strength
  [-18, [0.0022, 0.003, 0.0065], [0.007, 0.0085, 0.013], [0.35, 0.45, 0.7], 0, 0.05],
  [-9, [0.007, 0.012, 0.035], [0.04, 0.045, 0.07], [0.4, 0.45, 0.7], 0, 0.12],
  [-4, [0.03, 0.06, 0.15], [0.34, 0.23, 0.2], [1, 0.4, 0.2], 0, 0.3],
  [0, [0.09, 0.17, 0.36], [0.78, 0.44, 0.26], [1, 0.46, 0.2], 0.7, 0.55],
  [6, [0.13, 0.27, 0.55], [0.78, 0.62, 0.48], [1, 0.68, 0.42], 2.1, 0.8],
  [18, [0.12, 0.29, 0.66], [0.6, 0.7, 0.8], [1, 0.86, 0.7], 3.3, 1],
  [45, [0.09, 0.25, 0.66], [0.52, 0.68, 0.86], [1, 0.95, 0.87], 4.1, 1.1],
  [90, [0.07, 0.22, 0.62], [0.48, 0.66, 0.88], [1, 0.97, 0.92], 4.4, 1.15],
];
const mix = (a, b, t) => (Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * t) : a + (b - a) * t);
export function skyPalette(deg) { let i = 0; while (i < K.length - 2 && deg > K[i + 1][0]) i++; const t = Math.max(0, Math.min(1, (deg - K[i][0]) / (K[i + 1][0] - K[i][0]))); return [1, 2, 3, 4, 5].map((k) => mix(K[i][k], K[i + 1][k], t)); }
const dirOf = (az, el) => new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));

export class Sky {
  constructor(renderer, scene) {
    this.scene = scene; this.u = { uZen: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uSunC: { value: new THREE.Color() }, uSun: { value: new THREE.Vector3() }, uMoon: { value: new THREE.Vector3() }, uPhase: { value: 0.5 }, uCloud: { value: 0.3 }, uDark: { value: 0 }, uCloudC: { value: new THREE.Color() }, uShade: { value: new THREE.Color() }, uTime: U.uTime, uNoise: U.uNoise, uWind: U.uWind, uGlow: { value: 0 }, uDisc: { value: 1 }, uFlat: { value: 0 } };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.u, side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
      vertexShader: 'varying vec3 d; void main(){ d=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p; }',
      fragmentShader: /* glsl */ `varying vec3 d; uniform vec3 uZen,uHor,uSunC,uSun,uMoon,uCloudC,uShade; uniform float uPhase,uCloud,uDark,uTime,uGlow,uDisc,uFlat; uniform sampler2D uNoise; uniform vec2 uWind;
      float h(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
      float cl(vec2 p){ vec2 m=uWind*uTime*.000012; return texture2D(uNoise,p*.21+m).r*.5+texture2D(uNoise,p*.63+m*1.6).r*.27+texture2D(uNoise,p*1.7+m*2.).g*.14+texture2D(uNoise,p*1.5+m*3.).b*.09; }
      void main(){ vec3 v=normalize(d); float y=max(v.y,0.), s=max(dot(v,uSun),0.);
        vec3 c=mix(uHor,uZen,1.-pow(1.-y,3.2)); c+=uSunC*(pow(s,6.)*.12+pow(s,60.)*.25)*(1.-uDark)*(1.-y*.5);
        float night=smoothstep(.12,.0,uHor.b); if(night>0.){ vec3 q=floor(v*210.); float st=h(q); vec3 f=fract(v*210.)-.5; c+=night*step(.9965,st)*smoothstep(.28,.0,length(f))*(.25+.9*fract(st*917.))*smoothstep(0.,.25,v.y); }
        c+=uSunC*uDisc*(1.-uDark)*smoothstep(.99992,.99997,s)*30.;
        float md=dot(v,uMoon); if(md>.99985){ vec3 r=normalize(cross(uMoon,vec3(0.,1.,0.))), t=cross(r,uMoon); vec2 p=vec2(dot(v,r),dot(v,t))/.0168; float L=length(p); if(L<1.){ float x=p.x/sqrt(max(.001,1.-p.y*p.y)); float lit=uPhase<.5?smoothstep(-.06,.06,-x-cos(uPhase*6.2832)):smoothstep(-.06,.06,x-cos(uPhase*6.2832)); c+=uDisc*lit*vec3(1.,.96,.88)*(.55+.45*texture2D(uNoise,p*.13).r)*smoothstep(1.,.93,L)*.9; } } c+=vec3(.5,.55,.7)*pow(max(md,0.),900.)*.05*night;
        if(v.y>.012){ vec2 p=v.xz/(v.y+.09)*.55; float n=cl(p), n2=cl(p+uSun.xz*.05); float cov=mix(.80,.22,uCloud); float a=smoothstep(cov,cov+.2,n); float lgt=clamp(.55+(n-n2)*5.,0.,1.); vec3 cc=mix(uShade,uCloudC,lgt*(1.-.55*smoothstep(cov+.12,cov+.42,n))); cc+=uSunC*pow(s,12.)*.3*(1.-uDark); a*=smoothstep(.012,.16,v.y); c=mix(c,cc,a*.94); }
        c=mix(c,uShade,uDark*.55*smoothstep(0.,.2,v.y)); c+=uGlow*vec3(.055,.036,.02)*pow(1.-y,5.);
        if(v.y<0.)c=mix(c,uHor*.6,min(1.,-v.y*6.)); c=mix(c,vec3(dot(c,vec3(.3,.55,.15)))*vec3(1.03,1.,.95),uFlat); gl_FragColor=vec4(c,1.); }`,
    });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), mat); this.dome.frustumCulled = false; this.dome.renderOrder = -100;
    this.envScene = new THREE.Scene(); this.envScene.add(this.dome.clone()); scene.add(this.dome);
    this.pmrem = new THREE.PMREMGenerator(renderer); this.sun = new THREE.DirectionalLight(0xffffff, 3); this.sun.castShadow = true; scene.add(this.sun, this.sun.target);
    scene.fog = new THREE.FogExp2(0xffffff, 0.0001); this.dir = new THREE.Vector3(0, 1, 0);
  }
  /** `wx` has cloud (0-1), visibility (m), storm (0-1). */
  set(sun, moon, wx) {
    const deg = (sun.el * 180) / Math.PI, [zen, hor, sc, si, amb] = skyPalette(deg), u = this.u, cl = wx.cloud, over = Math.max(0, (cl - 0.55) / 0.45) * 0.85, grey = (c, k) => { const l = c[0] * 0.3 + c[1] * 0.55 + c[2] * 0.15; return c.map((q) => q + (l * 0.92 - q) * k); };
    const z = grey(zen, over).map((q) => q * (1 - over * 0.1)), h = grey(hor, over * 0.9).map((q) => q * (1 - over * 0.2));
    u.uZen.value.fromArray(z); u.uHor.value.fromArray(h); u.uSunC.value.fromArray(sc).multiplyScalar(Math.min(1, si + 0.15)); u.uSun.value.copy(dirOf(sun.az, sun.el)); u.uMoon.value.copy(dirOf(moon.az, moon.el)); u.uPhase.value = moon.phase; u.uCloud.value = cl; u.uDark.value = over;
    const l = h[0] * 0.3 + h[1] * 0.5 + h[2] * 0.2, warm = sc.map((q) => q * (0.25 + Math.min(1, si / 3))); u.uCloudC.value.fromArray(warm.map((q, i) => q * 0.85 * Math.min(1, l * 2.2) + h[i] * 0.45)); u.uShade.value.fromArray(h.map((q, i) => q * 0.42 + z[i] * 0.22));
    const day = si > 0.05; U.uNight.value = Math.max(0, Math.min(1, (3 - deg) / 7)); u.uGlow.value = U.uNight.value * (0.5 + cl);
    const k = Math.max(0, Math.min(1, si / 0.35)); // moonlight hands over to sunlight through twilight: no step in direction, colour or strength at dawn and dusk
    this.dir.copy(u.uMoon.value).lerp(u.uSun.value, k); if (this.dir.lengthSq() < 1e-6) this.dir.copy(u.uSun.value); if (this.dir.y < 0.06) this.dir.y = 0.06; this.dir.normalize();
    this.sun.color.fromArray([0.55, 0.66, 1].map((q, i) => q + (sc[i] - q) * k)); this.sun.intensity = 1.3 * si * (1 - over * 0.93) * (1 - cl * 0.15) + (1 - k) * Math.max(0, moon.el > 0 ? 0.16 * (1 - Math.abs(moon.phase - 0.5) * 1.8) * (1 - over * 0.8) : 0);
    this.scene.fog.color.setRGB(h[0], h[1], h[2]).addScalar(0).multiplyScalar(0.96); this.scene.fog.density = 1.9 / Math.max(120, Math.min(26000, wx.visibility)); this.ambient = amb; this.deg = deg;
    u.uDisc.value = 0; u.uFlat.value = 0.72; const rt = this.pmrem.fromScene(this.envScene, 0, 0.01, 10); this.env?.dispose(); this.env = rt; this.scene.environment = rt.texture; u.uDisc.value = 1; u.uFlat.value = 0;
    this.scene.environmentIntensity = day || deg > -9 ? 1.02 : 1.5;
    // eyes adapt: a dim night is still readable
    this.exposure = deg > 10 ? 0.92 : deg > -3 ? 0.92 + ((10 - deg) / 13) * 0.35 : 1.27 + Math.min(1, (-3 - deg) / 12) * 0.75; this.exposure *= 1 + over * 0.35 * k;
  }
}
