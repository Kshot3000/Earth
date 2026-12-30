import * as THREE from 'three';
import { U } from './shared.js';
/** Rain streaks and snowflakes in a box that travels with the camera. */
export class Precipitation {
  constructor(scene, n = 7000) {
    const g = new THREE.InstancedBufferGeometry(), r = new Float32Array(n * 4).map(Math.random); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('aR', new THREE.InstancedBufferAttribute(r, 4)); this.n = n;
    this.u = { uTime: U.uTime, uWind: U.uWind, uCam: U.uCam, uSnowing: { value: 0 }, uCol: { value: new THREE.Color() } };
    const m = new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'attribute vec4 aR; uniform float uTime,uSnowing; uniform vec2 uWind; uniform vec3 uCam; varying vec2 q; varying float f; void main(){ q=position.xy; float B=uSnowing>.5?24.:30.; vec3 vel=uSnowing>.5?vec3(uWind.x*.55,-1.5-aR.w,uWind.y*.55):vec3(uWind.x*.6,-11.-3.*aR.w,uWind.y*.6); float T=mod(uTime,3600.); vec3 p=aR.xyz*B+vel*T; if(uSnowing>.5)p.xz+=vec2(sin(T*1.3+aR.w*40.),cos(T*1.1+aR.w*30.))*.35; p=mod(p-uCam+B*.5,B)-B*.5+uCam; vec4 v=viewMatrix*vec4(p,1.); f=(1.-smoothstep(B*.3,B*.5,length(p-uCam)))*smoothstep(.4,1.4,length(p-uCam)); if(uSnowing>.5){ v.xy+=(position.xy-vec2(0.,.5))*vec2(.02,.04)*(.6+aR.w); } else { vec3 d=(viewMatrix*vec4(normalize(vel),0.)).xyz; v.xyz-=d*position.y*.42; v.x+=position.x*.0045; } gl_Position=projectionMatrix*v; }', fragmentShader: 'uniform vec3 uCol; uniform float uSnowing; varying vec2 q; varying float f; void main(){ float a=uSnowing>.5?(1.-smoothstep(.3,1.,length(vec2(q.x,q.y*2.-1.)))):.3*(1.-abs(q.x)); gl_FragColor=vec4(uCol,a*f*(uSnowing>.5?.85:.75)); }' });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 10; this.mesh.visible = false; scene.add(this.mesh);
  }
  set(wx, fog) { const k = Math.max(wx.rain, wx.snow); this.mesh.visible = k > 0; this.u.uSnowing.value = wx.snow > 0 ? 1 : 0; this.mesh.geometry.instanceCount = Math.floor(this.n * (0.3 + k * 0.7)); this.u.uCol.value.copy(fog).lerp(new THREE.Color(1, 1, 1), 0.3 * (1 - U.uNight.value) + 0.06); }
}
