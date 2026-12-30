import * as THREE from 'three';
import { patch, U, blackTexture } from './shared.js';

/** Terrain: reads the flat ground drawing and adds close-up detail, snow, puddles and aerial photos. */
export function groundMaterial(tileTex, S, far = false) {
  const img = { value: blackTexture }, has = { value: 0 };
  const m = patch(new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 }), far ? 'ground-far' : 'ground', {
    uniforms: { uTile: { value: tileTex }, uImg: img, uHasImg: has, uSize: { value: S }, uDetail: U.uDetail },
    vertHead: 'varying vec2 vL;', vert: 'vL=position.xz;',
    fragHead: `varying vec2 vL; uniform sampler2D uTile,uImg; uniform float uHasImg,uSize; uniform vec4 uDetail;`,
    color: `
      ${far ? 'if(vW.x>uDetail.x&&vW.z>uDetail.y&&vW.x<uDetail.z&&vW.z<uDetail.w)discard;' : ''}
      vec4 g=texture2D(uTile,vL/uSize); float dist=distance(vW,uCam);
      ${far ? '' : `vec2 qm=(vW.xz-uMidR.xy)/uMidR.z, qn=(vW.xz-uNearR.xy)/uNearR.z; vec4 gm=texture2D(uMid,qm), gn=texture2D(uNear,qn);
      vec2 em=abs(qm-.5), en=abs(qn-.5); g=mix(g,gm,1.-smoothstep(.44,.49,max(em.x,em.y))); g=mix(g,gn,1.-smoothstep(.42,.48,max(en.x,en.y)));`}
      if(g.a<.24)discard;
      vec4 n0=texture2D(uNoise,vW.xz*.0031), n1=texture2D(uNoise,vW.xz*.043), n2=texture2D(uNoise,vW.xz*.61);
      vec3 photoTilt=vec3(0.); float paved=smoothstep(.56,.92,g.a), fine=1.-smoothstep(12.,70.,dist); vec3 c=toLin(g.rgb);
      float green=clamp((g.g-max(g.r*.96,g.b))*9.,0.,1.); float lum=dot(c,vec3(.3,.6,.1));
      vec3 nat=mix(c,vec3(1.32,1.06,.62)*lum*1.05,uWinter*mix(.35,.8,green));
      nat*=.66+.5*n0.g+.34*(n1.g-.5)+.22*(n1.a-.5); nat=mix(nat,nat*vec3(1.16,1.,.76),smoothstep(.52,.75,n1.r)*.6); nat*=1.+fine*(n2.b-.5)*.95;
      vec3 pav=c*(.84+.2*n0.r+.2*n1.g); pav*=1.+fine*(n2.a-.5)*.42;
      float crack=(1.-smoothstep(0.,.028,abs(texture2D(uNoise,vW.xz*.019).g-.5)))*smoothstep(.45,.65,n0.b); pav*=1.-.45*crack*(1.-smoothstep(25.,90.,dist));
      ${far ? '' : `if(uTexOn>.5&&dist<260.){ // photo grain, at two sizes so the repeat does not show
        float con=smoothstep(.42,.5,g.g), sandy=smoothstep(.12,.2,g.r-g.b)*smoothstep(.6,.7,g.r), near=1.-smoothstep(120.,260.,dist); vec2 w=vW.xz, w2=mat2(.8,.6,-.6,.8)*w;
        vec3 as=photoC(w/4.,ASPHALT)*mix(vec3(1.),photoC(w2/13.,ASPHALT),.6), cc=photoC(w/3.,CONCRETE)*mix(vec3(1.),photoC(w2/9.,CONCRETE),.7), gr=photoC(w/2.,GRASS)*mix(vec3(1.),photoC(w2/7.3,GRASS),.6), sa=photoC(w/1.5,SAND)*photoC(w2/6.,SAND);
        pav*=mix(vec3(1.),mix(as,cc,con),near); nat*=mix(vec3(1.),mix(gr,sa,sandy),near);
        if(dist<70.){ vec3 np=mix(photoN(w/4.,ASPHALT),photoN(w/3.,CONCRETE),con), nn=mix(photoN(w/2.,GRASS),photoN(w/1.5,SAND),sandy), q=mix(nn*vec3(.8,.8,1.),np*vec3(.55,.55,1.),paved)*(1.-smoothstep(30.,70.,dist)); photoTilt=vec3(q.x,0.,-q.y); } }`}
      vec3 photo=texture2D(uImg,vL/uSize).rgb; float useP=uHasImg*smoothstep(${far ? '0.,1.' : '70.,420.'},dist);
      nat=mix(nat,photo*.9,useP*.85); pav=mix(pav,photo*.9,useP*${far ? '.9' : '.35'});
      c=mix(nat,pav,paved);
      float puddle=uWet*paved*smoothstep(.5,.72,n1.r+.25*(n0.g-.5)); c*=1.-uWet*mix(.22,.48,paved); 
      float sn=clamp(uSnow*mix(1.35,.5,paved),0.,1.); sn=smoothstep(1.-sn,1.25-sn,.18+.82*(n1.g*.6+n1.b*.4)+.1); c=mix(c,vec3(.72,.76,.82),sn);
      diffuseColor.rgb=c; cRough=mix(mix(.97,.9,paved),mix(.8,.32,paved),uWet); cRough=mix(cRough,.05,puddle); cRough=mix(cRough,.85,sn);
      cBump=vec3(n2.b-.5,0.,n2.a-.5)*fine*mix(.7,.22,paved)*(1.-puddle)*mix(1.,.35,uTexOn)+photoTilt*(1.-puddle)*(1.-sn);`,
  });
  m.userData = { img, has }; return m;
}

const FACADE = /* glsl */ `
varying vec2 vF; flat varying vec4 vI; varying vec3 vWN; uniform sampler2D uImg; uniform float uHasImg;
uniform vec4 uTileR;
float bx(vec2 p,vec2 b,float w){vec2 d=abs(p)-b;return 1.-smoothstep(-w,w,max(d.x,d.y));}
// the room behind a window: walls, floor and back wall found from the eye ray
vec3 roomAt(vec2 p,vec2 size,float depth,vec3 eye,vec2 id,float shop){
  vec3 o=vec3(p,0.), t=max(((step(0.,eye.xy)*size-o.xy)/eye.xy).xyy*vec3(1.,1.,0.),0.); float tz=depth/max(.001,eye.z), tm=min(min(t.x,t.y),tz); vec3 h=o+eye*tm; float r=h21(id), dk=mix(1.,.35,h.z/depth);
  vec3 wall=mix(vec3(.5,.45,.38),vec3(.36,.4,.42),r)*(.75+.4*h21(id+3.)); vec3 c=wall;
  if(tm==t.y)c=eye.y>0.?vec3(.6):vec3(.2,.14,.09); else { float s=tm==tz?h.x:h.z; if(h.y<mix(1.,2.1,shop)&&h21(vec2(floor(s/mix(1.1,.6,shop)),id.x+id.y))>.35){ float sh=1.-smoothstep(0.,.06,abs(fract(h.y/.42)-.04)); c=mix(vec3(.16,.11,.08),mix(vec3(.2,.17,.14),vec3(.62,.58,.52),h21(floor(vec2(s/.17,h.y/.42))+id))*mix(vec3(1.),vec3(.95,.6,.45),step(.75,h21(floor(vec2(s/.17,h.y/.42))+id+5.))),shop*(1.-sh)); } }
  return c*dk;
}
void facade(inout vec3 col,inout float rough,inout float metal,inout vec3 emis,inout vec3 bump){
  float dist=distance(vW,uCam), k=floor(vI.x+.01), seed=vI.y, len=vI.z, fh=fract(vI.w)*100., floors=floor(vI.w); bool front=fract(vI.x)>.25;
  vec2 fw=fwidth(vF); float w=max(max(fw.x,fw.y)*.7,.004), fade=1.-smoothstep(.014,.055,w), fineB=1.-smoothstep(.007,.026,w); vec4 n=texture2D(uNoise,vF*.11+seed*7.), ng=texture2D(uNoise,vW.xz*.05);
  if(k>=20.){
    if(k==20.){ col*=.75+.5*ng.g; if(uHasImg>.5){vec3 p=texture2D(uImg,(vW.xz-uTileR.xy)/uTileR.z).rgb; col=mix(col,p,.7);} rough=.95; }
    else if(k==21.&&uTexOn>.5){ vec2 q=vF/8.*vec2(1.,-1.); vec3 pn=photoN(q,SHINGLE); col*=photoC(q,SHINGLE)*(.86+.28*ng.g); bump+=vec3(0.,pn.y,0.)*.4*fineB; if(uHasImg>.5){vec3 p=texture2D(uImg,(vW.xz-uTileR.xy)/uTileR.z).rgb; col=mix(col,p,.3);} rough=.93; }
    else if(k==21.){ float r=vF.y/.15; float row=floor(r); bump.y-=.35*fineB*smoothstep(.8,1.,fract(r)); float tab=h21(vec2(floor(vF.x/.32+row*.5),row)+seed); col*=mix(1.,.76+.42*tab,fade)*(.84+.3*n.g); col*=1.-.35*fade*smoothstep(.82,1.,fract(r)); if(uHasImg>.5){vec3 p=texture2D(uImg,(vW.xz-uTileR.xy)/uTileR.z).rgb; col=mix(col,p,.45);} rough=.93; }
    else if(k==22.){ col*=1.-.25*fade*smoothstep(.8,1.,abs(fract(vF.x/.4)*2.-1.)); rough=.5; metal=.5; }
    else if(k==24.){ emis=col*(.3+uNight*9.); }
    else { col*=.88+.2*n.g; rough=.7; }
    return;
  }
  bool brick=col.r-col.b>.17&&k!=8.; float v=vF.y, u=vF.x; vec3 base=toLin(col); 
  // wall surface
  if(brick&&uTexOn>.5){ vec2 q=vec2(u,-v)/4.; vec3 pn=photoN(q,BRICK); base*=photoC(q,BRICK)*mix(vec3(1.),photoC(q*.37+.4,PLASTER),.5); bump+=(vec3(vWN.z,0.,-vWN.x)*pn.x+vec3(0.,pn.y,0.))*.8; }
  else if(brick){ vec2 b=vec2(u/.22,v/.075); b.x+=.5*mod(floor(b.y),2.); vec2 f=fract(b); float m=max(smoothstep(.9,.97,f.x),smoothstep(.82,.92,f.y)); base*=mix(1.,.78+.44*h21(floor(b)),fineB); base=mix(base,vec3(.42,.39,.35),m*fineB*.7); bump.y+=fineB*.55*(smoothstep(.8,.95,f.y)-(1.-smoothstep(0.,.14,f.y))); bump+=fineB*.4*vec3(vWN.z,0.,-vWN.x)*(smoothstep(.93,1.,f.x)-(1.-smoothstep(0.,.06,f.x))); }
  else if(k<=2.&&k!=1.||k==1.){ float s=fract(v/.115); base*=1.-.42*fade*smoothstep(.86,.98,s); base*=1.+.05*(h21(vec2(floor(v/.115),floor(u/3.6+h21(vec2(floor(v/.115),seed))*3.)))-.5); bump.y-=.18*fineB*(1.-s); }
  else if(k==5.){ base*=1.-.22*(1.-smoothstep(.03,.12,w))*smoothstep(.55,.95,abs(fract(u/.3)*2.-1.)); rough=.55; metal=.25; }
  else if(k==8.){ base*=1.-.35*fade*smoothstep(.9,.98,fract(u/.2)); }
  else { if(uTexOn>.5){ vec2 q=vec2(u,-v)/2.7+seed; vec3 pn=photoN(q,PLASTER); base*=photoC(q,PLASTER)*mix(vec3(1.),photoC(q*.31,CONCRETE),.5); bump+=(vec3(vWN.z,0.,-vWN.x)*pn.x+vec3(0.,pn.y,0.))*.5; } base*=1.-.14*fade*max(smoothstep(.97,.99,fract(u/1.6)),smoothstep(.96,.985,fract(v/.8))); }
  base*=.8+.36*n.g; base*=.97+.06*texture2D(uNoise,vec2(vF.x*.31,vF.y*.02)).b;
  if(v<0.&&k<9.){ base=vec3(.3,.29,.27)*(.75+.5*n.a)*photoC(vec2(u,-v)/1.7,CONCRETE); col=base; rough=.95; return; }
  if(k>=9.){col=base;return;}
  vec3 trim=(k==0.||k==1.||k==2.)&&!brick?vec3(.72,.71,.68):vec3(.5,.47,.42); float recess=0., glass=0., tr=0., door=0.; vec2 cell=vec2(0.); float litP=.42; vec3 doorC=toLin(vec3(.25+.3*fract(seed*5.),.2+.15*fract(seed*9.),.18+.25*fract(seed*13.)));
  if(floors<.5){ // gable end: one attic window
    if(len>5.&&k<3.){ vec2 p=vec2(u-len*.5,v-1.); tr=bx(p,vec2(.46,.62),w); glass=bx(p,vec2(.36,.52),w); cell=vec2(3.,9.); }
  } else {
    float bw=k==0.?2.8:k==2.?3.1:k==3.?3.4:k==5.?7.:k==6.?3.6:3., nb=max(1.,floor(len/bw)), cw=len/nb, ci=floor(u/cw), fu=(fract(u/cw)-.5)*cw, fi=clamp(floor(v/fh),0.,floors-1.), fv=v-fi*fh; cell=vec2(ci,fi); float h=h21(cell+seed*91.);
    vec2 hs=vec2(.5,.7); float mid=1.55; bool win=len>1.9;
    if(k==0.){ hs=vec2(h>.6?.78:.46,.68); mid=1.5; win=win&&h>.2; if(front&&fi==0.&&ci==floor(nb*.5)){ win=false; tr=bx(vec2(fu,v-1.08),vec2(.6,1.18),w); door=bx(vec2(fu,v-1.03),vec2(.47,1.03),w); } }
    else if(k==1.){ win=false; if(front||len>5.&&seed>.8){ float gw=min(len*.42,2.4); tr=bx(vec2(u-len*.5,v-1.1),vec2(gw+.12,1.2),w); door=bx(vec2(u-len*.5,v-1.08),vec2(gw,1.08),w); doorC=vec3(.62,.61,.58)*(1.-.25*fade*smoothstep(.9,.98,fract(v/.54))); } }
    else if(k==2.){ hs=vec2(.75,.72); mid=1.5; if(front&&fi==0.&&ci==floor(nb*.5)){ win=false; tr=bx(vec2(fu,v-1.2),vec2(1.15,1.25),w); glass=bx(vec2(fu,v-1.1),vec2(.95,1.1),w); } }
    else if(k==3.){ hs=vec2(.55,.95); mid=1.8; if(fi==0.){ win=false; if(front){ float pw=len/max(1.,floor(len/1.7)); glass=bx(vec2((fract(u/pw)-.5)*pw,v-1.55),vec2(pw*.5-.05,1.25),w)*step(.25,u)*step(u,len-.25); tr=step(v,2.95); litP=.72; vec3 sg=mix(vec3(.16,.17,.18),vec3(.62,.58,.5),step(.5,fract(seed*7.))); sg=mix(sg,vec3(.3,.12,.1),step(.8,fract(seed*3.))); float sb=bx(vec2(u-len*.5,v-3.4),vec2(len*.5-.12,.42),w); base=mix(base,toLin(sg),sb); } } }
    else if(k==4.||k==7.){ hs=vec2(cw*.36,fh*.27); mid=fh*.52; if(front&&fi==0.&&ci==floor(nb*.5)){ win=false; tr=bx(vec2(fu,v-1.4),vec2(cw*.46,1.5),w); glass=bx(vec2(fu,v-1.25),vec2(cw*.4,1.25),w); } litP=.3; }
    else if(k==5.){ hs=vec2(1.1,.4); mid=floors*fh-1.3; win=win&&fi==0.; litP=.35; if(front&&h>.45){ door=bx(vec2(fu,v-1.6),vec2(1.6,1.6),w); doorC=vec3(.45,.46,.46)*(1.-.25*fade*smoothstep(.85,.95,fract(v/.35))); } fv=v; }
    else if(k==6.){ hs=vec2(.42,fh*.28); mid=fh*.5; litP=.25; if(front&&ci==floor(nb*.5)){ win=false; tr=bx(vec2(fu,v-1.4),vec2(1.15,1.5),w); door=bx(vec2(fu,v-1.25),vec2(.95,1.25),w); doorC=vec3(.12,.05,.03);} }
    else if(k==8.){ win=win&&h>.6; hs=vec2(.4,.4); if(front&&ci==floor(nb*.5)){ win=false; door=bx(vec2(fu,v-1.6),vec2(1.5,1.6),w); doorC=vec3(.5,.48,.45);} }
    if(win){ vec2 p=vec2(fu,fv-mid); if(k==6.&&p.y>hs.y-.42)p.y+=p.x*p.x*1.3; float t=k==0.||k==2.?.1:.06; tr=max(tr,bx(p,hs+t,w)); float g=bx(p,hs,w); recess=(1.-smoothstep(0.,.16,hs.y-p.y))*.7+(1.-smoothstep(0.,.1,hs.x-abs(p.x)))*.35; g*=1.-bx(vec2(p.x,p.y),vec2(hs.x,.025),w)*step(k,2.5); g*=1.-bx(vec2(mod(p.x+hs.x,hs.x)-hs.x*.5,0.),vec2(.0,1.),w); if(hs.x>.6)g*=1.-bx(p,vec2(.03,hs.y),w); glass=max(glass,g);
      if(k>=2.&&k!=5.&&k!=6.&&k<8.&&(brick||k>2.)){ float sill=bx(vec2(fu,fv-mid+hs.y+.12),vec2(hs.x+.14,.07),w), lin=bx(vec2(fu,fv-mid-hs.y-.15),vec2(hs.x+.12,.1),w)*step(.25,fract(seed*17.)); base=mix(base,vec3(.46,.43,.37),max(sill,lin)*(1.-tr)); base*=1.-.35*bx(vec2(fu,fv-mid+hs.y+.23),vec2(hs.x+.14,.04),max(w,.03)); bump.y+=sill*.5; } }
  }
  if(floors>.5&&k<=2.)base*=mix(.62,1.,smoothstep(.0,.55,floors*fh-v)); // under the eaves
  tr*=1.-glass; base*=mix(.72,1.,smoothstep(0.,.7,v)); base*=1.-.1*smoothstep(.4,.9,texture2D(uNoise,vec2(vF.x*.23,vF.y*.02)+seed).g)*(1.-smoothstep(0.,3.5,v)); base=mix(base,trim,clamp(tr,0.,1.)); base=mix(base,doorC,door);
  float r1=h21(cell+seed*37.), r2=h21(cell*1.7+seed*17.), lit=step(r1,litP*mix(1.,.28,uLate))*uNight; vec3 room=mix(vec3(1.,.62,.3),vec3(.95,.86,.7),r2)*(.35+.9*r2);
  float cur=k<3.?smoothstep(.25,.6,h21(cell*3.1+seed*7.)):.15; vec3 pane=mix(vec3(.018,.022,.026),vec3(.3,.29,.27),cur*.45);
  if(glass>0.&&dist<90.&&floors>.5){ vec3 V=normalize(vW-uCam), T=vec3(vWN.z,0.,-vWN.x); vec3 eye=vec3(dot(V,T),V.y,max(.02,-dot(V,vWN))); float bw2=k==3.&&v<fh?len:len/max(1.,floor(len/3.)), shop=k==3.&&v<fh?1.:0.; vec2 q=vec2(mod(u,bw2),v-fh*clamp(floor(v/fh),0.,floors-1.)); vec3 rm=roomAt(q,vec2(bw2,fh),shop>.5?7.:4.,eye,vec2(floor(u/bw2),floor(v/fh))+seed*31.,shop);
    float day=1.-uNight; vec3 seen=rm*mix(.09,.16,shop)*day; float open=(1.-cur*.8)*(1.-smoothstep(60.,90.,dist)); pane=mix(pane,seen,open*day); emis+=glass*lit*open*rm*room*mix(.7,.3,shop); }
  pane*=1.-min(.85,recess); base=mix(base,pane,glass); rough=mix(rough,.06,glass); metal=mix(metal,.35,glass); emis+=glass*lit*room*(.8+.4*n.b)*(k==3.&&v<fh?mix(.42,.16,uTexOn):.62); col=base;
}`;
/** Delivered house and shop models stand in for the generated ones inside this distance. */
export let MODEL_REACH = 170;
/** Call before any material is made: the distance is compiled into the shaders. */
export const setModelReach = (m) => { MODEL_REACH = m; };
export function buildingMaterial(S, ox, oz, swap = false) {
  const img = { value: blackTexture }, has = { value: 0 };
  const m = patch(new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0, side: THREE.DoubleSide }), swap ? `facade-swap-${MODEL_REACH}` : 'facade', {
    uniforms: { uImg: img, uHasImg: has, uTileR: { value: new THREE.Vector4(ox, oz, S, 0) } },
    vertHead: `${swap ? 'attribute vec2 aAt;' : ''} attribute vec2 aF; attribute vec4 aI; attribute vec3 aC; varying vec2 vF; flat varying vec4 vI; varying vec3 vWN; varying vec3 vC;`, vert: `vF=aF; vI=aI; vC=aC; vWN=normal; ${swap ? `if(distance((modelMatrix*vec4(aAt.x,0.,aAt.y,1.)).xz,uCam.xz)<${MODEL_REACH.toFixed(1)})transformed*=0.;` : ''}`,
    fragHead: `varying vec3 vC;\n${FACADE}`,
    color: `vec3 fc=vC; if(vI.x>=20.)fc=toLin(fc); facade(fc,cRough,cMetal,cEmis,cBump);
      if(vWN.y>.35){ float s=texture2D(uNoise,vW.xz*.09).g; float sn=clamp(uSnow*1.5,0.,1.); fc=mix(fc,vec3(.74,.78,.84),smoothstep(1.-sn,1.2-sn,s*.8+.15)); fc*=1.-.25*uWet; cRough=mix(cRough,.45,uWet*.6); }
      diffuseColor.rgb=fc;`,
  });
  m.userData = { img, has }; return m;
}

export function waterMaterial() {
  return patch(new THREE.MeshStandardMaterial({ color: 0x0c1c22, roughness: 0.09, metalness: 0 }), 'water', {
    color: `float dist=distance(vW,uCam); vec2 p=vW.xz; vec2 wd=uWind*.05; float amp=.05+min(.2,length(uWind)*.012);
      mat2 rt=mat2(.8,.6,-.6,.8); vec4 a=mix(texture2D(uNoise,p*.0137+wd*uTime*.3),texture2D(uNoise,rt*p*.0227+wd*uTime*.35),.5), b=texture2D(uNoise,rt*rt*p*.071-wd*uTime*.5+.3), d=texture2D(uNoise,p*.29+wd.yx*uTime*1.6);
      float f1=1.-smoothstep(60.,1100.,dist)*.93, f2=1.-smoothstep(20.,160.,dist); vec2 nn=(a.gb-.5)*1.1*f1+(b.gb-.5)*.9*f1+(d.ba-.5)*.6*f2; cBump=vec3(nn.x,0.,nn.y)*amp*5.;
      cRough=mix(.3,.08,f1); diffuseColor.rgb=mix(vec3(.014,.04,.05),vec3(.02,.056,.063),a.r); float crest=smoothstep(.74,.86,a.g*.5+b.g*.5)*smoothstep(5.,14.,length(uWind)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.55),crest*.6*f1);`,
  });
}
export const bankMaterial = () => patch(new THREE.MeshStandardMaterial({ color: 0x6e6a62, roughness: 0.95, side: THREE.DoubleSide }), 'bank', { color: 'vec4 n=texture2D(uNoise,vec2(vW.x+vW.z,vW.y*2.)*.21), n2=texture2D(uNoise,(vW.xz+vW.y)*.9); diffuseColor.rgb*=.45+.7*n.b+.4*(n2.b-.5);' });
/** Cars, people, signs: ordinary materials that also catch the street lamps. */
export const lit = (mat, key = 'lit', extra = {}) => patch(mat, key, { ...extra, calm: true });
/** Lamps on cars: instance colour black means switched off. */
export const lamp = (mat, key) => patch(mat, key, { color: '\n#ifdef USE_COLOR\n diffuseColor.rgb=diffuse; totalEmissiveRadiance*=vColor.r;\n#endif\n' });

/** Materials that arrive inside a delivered building or street object keep their own colour. `reach` hides copies beyond MODEL_REACH. */
export function modelMaterial(src, name, reach) {
  const glass = name === 'glass', lamp = /^light/.test(name), m = new THREE.MeshStandardMaterial({ color: src.color, roughness: src.roughness ?? 0.8, metalness: src.metalness ?? 0, side: THREE.DoubleSide });
  const row = /brick/.test(name) ? 0.075 : name === 'shingle' ? 0.13 : name === 'siding' ? 0.16 : 0;
  const layer = /brick/.test(name) ? ['BRICK', '4.'] : name === 'shingle' ? ['SHINGLE', '8.'] : name === 'concrete' ? ['CONCRETE', '3.'] : null;
  const color = `vec4 n0=texture2D(uNoise,vW.xz*.11+vW.y*.07); float dist=distance(vW,uCam);
    ${glass ? 'float q=h21(floor(vW.xz*.29)+floor(vW.y*.34)*7.); cEmis+=vec3(1.,.64,.34)*step(.58,q)*uNight*mix(.55,.2,uLate); cRough=.06; cMetal=.35; diffuseColor=vec4(.02,.025,.03,1.);' : lamp ? 'cEmis+=vec3(1.,.8,.5)*uNight*7.;' : `diffuseColor.rgb*=.78+.42*n0.g;
    ${layer ? `vec3 fn=normalize(cross(dFdx(vW),dFdy(vW))); vec2 q=(abs(fn.y)>.8?vW.xz:abs(fn.x)>abs(fn.z)?vec2(vW.z,-vW.y):vec2(vW.x,-vW.y))/${layer[1]}; diffuseColor.rgb*=photoC(q,${layer[0]}); vec3 pn=photoN(q,${layer[0]}); cBump+=vec3(0.,pn.y,0.)*.6;` : ''}
    ${row ? `if(uTexOn<.5){ float r=vW.y/${row}, fine=1.-smoothstep(10.,45.,dist); diffuseColor.rgb*=mix(1.,.72+.5*h21(vec2(floor(r),floor((vW.x+vW.z)/.22+.5*mod(floor(r),2.)))),fine*.7); diffuseColor.rgb*=1.-.3*fine*smoothstep(.8,.95,fract(r)); }` : ''}
    float up=dot(normalize(vNormal)*(gl_FrontFacing?1.:-1.),(viewMatrix*vec4(0.,1.,0.,0.)).xyz); float sn=clamp(uSnow*1.5,0.,1.)*smoothstep(.3,.6,up); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.74,.78,.84),smoothstep(1.-sn,1.2-sn,n0.g*.8+.15));`}`;
  return patch(m, `model-${glass ? 'glass' : lamp ? 'lamp' : layer ? layer[0] : row}-${reach ? MODEL_REACH : 0}`, { color, vert: reach ? `
#ifdef USE_INSTANCING
 if(distance(instanceMatrix[3].xz,uCam.xz)>${MODEL_REACH.toFixed(1)})transformed*=0.;
#endif` : '' });
}
