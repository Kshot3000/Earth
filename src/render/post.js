// Draws the scene, then darkens corners, eaves and the ground under cars where little sky light gets in.
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const VERT = 'varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
const VIEW = `uniform sampler2D tDepth; uniform mat4 uInv; uniform float uRev;
  uniform vec2 uPx; vec2 snap(vec2 q){ return (floor(q/uPx)+.5)*uPx; } // depth is only true at pixel centres
  float raw(vec2 q){ return texture2D(tDepth,q).r; }
  bool sky(float d){ return uRev>.5?d<=1e-7:d>=.9999999; }
  vec3 view(vec2 q,float d){ vec4 p=uInv*vec4(q*2.-1.,uRev>.5?d:d*2.-1.,1.); return p.xyz/p.w; }`;

export class ScenePass extends Pass {
  constructor(scene, camera, samples, fine) {
    super(); this.scene = scene; this.camera = camera; this.needsSwap = true;
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples, depthTexture: new THREE.DepthTexture(4, 4, THREE.FloatType) });
    this.ao = new THREE.WebGLRenderTarget(4, 4, { format: THREE.RGFormat, type: THREE.HalfFloatType, depthBuffer: false });
    const shared = { tDepth: { value: this.rt.depthTexture }, uInv: { value: new THREE.Matrix4() }, uRev: { value: 0 }, uPx: { value: new THREE.Vector2() } };
    this.shared = shared;
    this.find = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: { ...shared, uProj: { value: 1 }, uAspect: { value: 1 } }, vertexShader: VERT, depthTest: false, depthWrite: false, fragmentShader: `varying vec2 vUv; uniform float uProj,uAspect; ${VIEW}
      const int N=${fine ? 18 : 10};
      void main(){ vec2 at=snap(vUv); float d=raw(at); if(sky(d)){gl_FragColor=vec4(1.,1e4,0.,1.);return;} vec3 p=view(at,d); float z=-p.z; if(z>180.){gl_FragColor=vec4(1.,z,0.,1.);return;}
        // the nearer neighbour on each side gives a clean normal at edges
        vec2 ex=vec2(uPx.x,0.), ey=vec2(0.,uPx.y); vec3 r=view(at+ex,raw(at+ex))-p, l=p-view(at-ex,raw(at-ex)), u=view(at+ey,raw(at+ey))-p, b=p-view(at-ey,raw(at-ey));
        vec3 n=normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(u.z)<abs(b.z)?u:b));
        float rot=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832, R=mix(1.1,3.2,smoothstep(8.,70.,z)), rad=clamp(R*uProj/z*.5,.004,.16), occ=0.;
        for(int i=0;i<N;i++){ float t=(float(i)+.5)/float(N), a=rot+t*6.2832*3.; vec2 q=snap(vUv+vec2(cos(a)/uAspect,sin(a))*rad*t); if(q.x<0.||q.y<0.||q.x>1.||q.y>1.)continue; float dq=raw(q); if(sky(dq))continue; vec3 v=view(q,dq)-p; float vv=dot(v,v), c=max(0.,dot(v,n)-.012-.0016*z); occ+=c/(sqrt(vv)+.02)*(1.-smoothstep(R*.35,R*1.3,sqrt(vv))); }
        float ao=clamp(1.-occ*2.1/float(N),0.,1.); gl_FragColor=vec4(mix(ao*ao*.55+ao*.45,1.,smoothstep(90.,180.,z)),z,0.,1.); }` }));
    this.mix = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: { ...shared, tScene: { value: this.rt.texture }, tAO: { value: this.ao.texture }, uHalf: { value: new THREE.Vector2() } }, vertexShader: VERT, depthTest: false, depthWrite: false, fragmentShader: `varying vec2 vUv; uniform sampler2D tScene,tAO; uniform vec2 uHalf; ${VIEW}
      void main(){ vec4 c=texture2D(tScene,vUv); float d=raw(vUv); if(!sky(d)){ float z=-view(vUv,d).z, s=0., w=0.; for(int y=-2;y<2;y++)for(int x=-2;x<2;x++){ vec2 q=texture2D(tAO,vUv+(vec2(x,y)+.5)*uHalf).rg; float k=1./(.02+abs(q.g-z)/(.02*z+.05)); s+=q.r*k; w+=k; }
        float ao=s/w, lum=dot(c.rgb,vec3(.3,.6,.1)); ao=mix(ao,1.,smoothstep(1.2,3.,lum)); c.rgb*=mix(vec3(ao),vec3(1.),vec3(.1,.07,.05)*(1.-ao)); } gl_FragColor=c; }` }));
  }
  setSize(w, h) { this.rt.setSize(w, h); const a = Math.ceil(w / 2), b = Math.ceil(h / 2); this.ao.setSize(a, b); this.shared.uPx.value.set(1 / w, 1 / h); this.mix.material.uniforms.uHalf.value.set(1 / a, 1 / b); }
  render(renderer, writeBuffer) {
    const auto = renderer.autoClear, cam = this.camera, u = this.find.material.uniforms; renderer.autoClear = true; renderer.setRenderTarget(this.rt); renderer.render(this.scene, cam); renderer.autoClear = false;
    this.shared.uInv.value.copy(cam.projectionMatrixInverse); this.shared.uRev.value = renderer.capabilities.reversedDepthBuffer ? 1 : 0; u.uProj.value = cam.projectionMatrix.elements[5]; u.uAspect.value = cam.aspect;
    renderer.setRenderTarget(this.ao); this.find.render(renderer); renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer); this.mix.render(renderer); renderer.autoClear = auto;
  }
  dispose() { this.rt.dispose(); this.ao.dispose(); this.find.dispose(); this.mix.dispose(); }
}
