import * as THREE from 'three';
import { floatRT, fsMat, type FsPass } from './bake';
import type { Quality } from '../api';

const DOWN = /* glsl */`
uniform sampler2D uT; uniform vec2 uPx; uniform float uFirst,uTh;
vec3 s(vec2 o){ return min(texture2D(uT,vUv+o*uPx).rgb,vec3(20.)); }
vec3 pre(vec3 c){ float m=max(c.r,max(c.g,c.b)); float k=clamp(m-uTh+.35,0.,.7); k=k*k/1.4; return c*max(k,m-uTh)/max(m,1e-4); }
void main(){
  vec3 a=s(vec2(-1.,-1.)),b=s(vec2(1.,-1.)),c=s(vec2(-1.,1.)),d=s(vec2(1.,1.)),e=s(vec2(0.));
  vec3 f=s(vec2(-2.,0.)),g=s(vec2(2.,0.)),h=s(vec2(0.,-2.)),i=s(vec2(0.,2.));
  vec3 r;
  if(uFirst>.5){ a=pre(a);b=pre(b);c=pre(c);d=pre(d);e=pre(e); float wa=1./(1.+max(a.r,a.g)*.35),wb=1./(1.+max(b.r,b.g)*.35),wc=1./(1.+max(c.r,c.g)*.35),wd=1./(1.+max(d.r,d.g)*.35),we=1./(1.+max(e.r,e.g)*.35); r=(a*wa+b*wb+c*wc+d*wd+e*we)/(wa+wb+wc+wd+we); }
  else r=(a+b+c+d)*.17+e*.16+(f+g+h+i)*.04;
  gl_FragColor=vec4(r,1.);
}`;
const UP = /* glsl */`
uniform sampler2D uT,uB; uniform vec2 uPx; uniform float uMix;
void main(){ vec3 c=texture2D(uT,vUv).rgb*4.; c+=(texture2D(uT,vUv+vec2(uPx.x,0.)).rgb+texture2D(uT,vUv-vec2(uPx.x,0.)).rgb+texture2D(uT,vUv+vec2(0.,uPx.y)).rgb+texture2D(uT,vUv-vec2(0.,uPx.y)).rgb)*2.;
 c+=texture2D(uT,vUv+uPx).rgb+texture2D(uT,vUv-uPx).rgb+texture2D(uT,vUv+vec2(uPx.x,-uPx.y)).rgb+texture2D(uT,vUv+vec2(-uPx.x,uPx.y)).rgb;
 gl_FragColor=vec4(texture2D(uB,vUv).rgb+c/16.*uMix,1.); }`;
const RAYS = /* glsl */`
// To runder med åtte prøver hver: den andre fyller mellomrommene i den første. Glatt uten støymønster.
uniform sampler2D uT; uniform vec2 uSun; uniform vec3 uHz; uniform float uAsp,uFirst;
void main(){ vec2 d=(uSun-vUv)*.86/(uFirst>.5?8.:64.), p=vUv; vec3 c=vec3(0.); float w=1.,W=0.;
 for(int i=0;i<8;i++){ if(uFirst>.5){ vec2 q=(p-uSun)*vec2(uAsp,1.); c+=min(texture2D(uT,p).rgb,vec3(5.))*w*smoothstep(.9,.05,length(q))*smoothstep(.0,.03,dot(uHz,vec3(p,1.))); /* bare lys over horisonten, ikke glitter */ w*=.87; } else c+=texture2D(uT,p).rgb; p+=d; }
 gl_FragColor=vec4(c/8.*(uFirst>.5?.95:1.),1.); }`;
const COMP = /* glsl */`
uniform sampler2D uT,uBloom,uRays,uSoft,uNoise; uniform float uBloomK,uRayK,uExpo,uUnder,uTime,uWet,uVig,uSat,uCon,uFlash,uAsp; uniform vec3 uRayC,uUCol,uLift,uGain;
vec3 tone(vec3 c){ // Khronos neutral med mykere skulder: fargene får beholde metningen
  float x=min(c.r,min(c.g,c.b)); float o=x<.08?x-6.25*x*x:.04; c-=o*.85; float p=max(c.r,max(c.g,c.b)); const float s=.60; if(p<s) return c;
  const float d=1.-s; float np=1.-d*d/(p+d-s); c*=np/p; float g=1.-1./(.13*(p-np)+1.); return mix(c,vec3(np),g); }
void main(){
  vec2 uv=vUv; float drops=0.;
  if(uUnder>.01){ vec2 n=texture2D(uNoise,uv*vec2(.55*uAsp,.55)+vec2(uTime*.013,uTime*.031)).bb-.5; n.y=texture2D(uNoise,uv*.5+vec2(.4-uTime*.021,.1)).b-.5; vec2 k=smoothstep(0.,.08,uv)*smoothstep(1.,.92,uv); uv+=n*.030*uUnder*k.x*k.y; }
  if(uWet>.01){ // noen få, runde dråper som siger. Bare inne i dem brytes bildet, og mykt mot kanten
    vec2 g=vec2(uv.x*uAsp,uv.y+uTime*.018)*3.; for(int i=0;i<2;i++){ vec2 q=g*(1.+.9*float(i))+float(i)*5.3, id=floor(q); vec4 h=fract(sin(vec4(dot(id,vec2(127.1,311.7)),dot(id,vec2(269.5,183.3)),dot(id,vec2(419.2,371.9)),dot(id,vec2(83.7,201.1))))*43758.5453);
      vec2 d=q-id-.5-(h.xy-.5)*.42; d.y*=.82; float r=.10+.17*h.z, m=smoothstep(1.,.25,length(d)/r)*step(h.w,.30+.25*uWet)*smoothstep(.02,.5,uWet); uv-=d*m*vec2(1./uAsp,1.)*.16/(1.+.9*float(i)); drops=max(drops,m); } }
  vec3 c=texture2D(uT,uv).rgb; vec3 bl=texture2D(uBloom,uv).rgb;
  c*=1.+drops*.09;
  c+=bl*uBloomK;
  if(uRayK>.001) c+=texture2D(uRays,uv).rgb*uRayK*uRayC;
  vec2 q=(vUv-.5)*vec2(uAsp,1.)/max(uAsp,1.); float v=dot(q,q);
  if(uUnder>.01){ c=mix(c,c*vec3(.55,.92,.95)+uUCol*.05,uUnder*.8); c*=1.-v*1.6*uUnder; }
  c*=uExpo; c=tone(max(c,0.)); 
  float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,uSat); c=max(c,0.);
  c=mix(c,c*c*(3.-2.*c),uCon); c=c*uGain+uLift*(1.-c)*(1.-c); c*=1.-v*uVig;
  c=mix(c*12.92,1.055*pow(max(c,0.),vec3(1./2.4))-.055,step(.0031308,c));
  c+=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.;
  gl_FragColor=vec4(c,1.);
}`;
// FXAA (kvalitet ca. 12) + lett oppskarping. Skalerer samtidig opp når oppløsningen er senket.
const FXAA = /* glsl */`
uniform sampler2D uT; uniform vec2 uPx; uniform float uSharp; uniform int uN;
float L(vec3 c){ return dot(c,vec3(.299,.587,.114)); }
void main(){
  vec3 m=texture2D(uT,vUv).rgb; float M=L(m);
  vec3 cn=texture2D(uT,vUv+vec2(0.,uPx.y)).rgb,cs=texture2D(uT,vUv-vec2(0.,uPx.y)).rgb,ce=texture2D(uT,vUv+vec2(uPx.x,0.)).rgb,cw=texture2D(uT,vUv-vec2(uPx.x,0.)).rgb;
  float n=L(cn),s=L(cs),e=L(ce),w=L(cw); float mx=max(M,max(max(n,s),max(e,w))),mn=min(M,min(min(n,s),min(e,w))),rg=mx-mn;
  vec3 sh=clamp(m+(m*4.-cn-cs-ce-cw)*uSharp*(1.-smoothstep(.08,.4,rg)),0.,1.);
  if(rg<max(.045,mx*.14)){ gl_FragColor=vec4(sh,1.); return; }
  float nw=L(texture2D(uT,vUv+uPx*vec2(-1.,1.)).rgb),ne=L(texture2D(uT,vUv+uPx).rgb),sw=L(texture2D(uT,vUv-uPx).rgb),se=L(texture2D(uT,vUv+uPx*vec2(1.,-1.)).rgb);
  float eh=abs(nw+sw-2.*w)+abs(n+s-2.*M)*2.+abs(ne+se-2.*e), ev=abs(nw+ne-2.*n)+abs(w+e-2.*M)*2.+abs(sw+se-2.*s); bool hz=ev>=eh;
  float l1=hz?s:w,l2=hz?n:e; float g1=abs(l1-M),g2=abs(l2-M); float st=hz?uPx.y:uPx.x; float la; if(g1>=g2){ st=-st; la=.5*(l1+M);} else la=.5*(l2+M); float gs=.25*max(g1,g2);
  vec2 u=vUv; if(hz) u.y+=st*.5; else u.x+=st*.5; vec2 of=hz?vec2(uPx.x,0.):vec2(0.,uPx.y);
  vec2 a=u-of,b=u+of; float ea=L(texture2D(uT,a).rgb)-la,eb=L(texture2D(uT,b).rgb)-la; bool ra=abs(ea)>=gs,rb=abs(eb)>=gs;
  for(int i=0;i<uN;i++){ if(ra&&rb) break; float k=i<3?1.:(i<6?2.:4.); if(!ra){ a-=of*k; ea=L(texture2D(uT,a).rgb)-la; ra=abs(ea)>=gs; } if(!rb){ b+=of*k; eb=L(texture2D(uT,b).rgb)-la; rb=abs(eb)>=gs; } }
  float da=hz?vUv.x-a.x:vUv.y-a.y,db=hz?b.x-vUv.x:b.y-vUv.y; bool near=da<db; float po=-min(da,db)/(da+db)+.5; bool ok=((near?ea:eb)<0.)!=(M<la); po=ok?po:0.;
  float av=(2.*(n+s+e+w)+nw+ne+sw+se)/12.; float sb=clamp(abs(av-M)/rg,0.,1.); sb=(-2.*sb+3.)*sb*sb; po=max(po,sb*sb*.6); vec2 fu=vUv; if(hz) fu.y+=po*st; else fu.x+=po*st;
  gl_FragColor=vec4(texture2D(uT,fu).rgb,1.);
}`;

const CFG: Record<Quality, { scale: number; dpr: number; msaa: number; mips: number; rays: number; fx: number }> = {
  lav: { scale: 0.7, dpr: 1, msaa: 0, mips: 4, rays: 0, fx: 3 },
  middels: { scale: 1, dpr: 1, msaa: 0, mips: 5, rays: 14, fx: 6 },
  hoy: { scale: 1, dpr: 1.5, msaa: 4, mips: 6, rays: 32, fx: 9 },
};

export class Post {
  scene!: THREE.WebGLRenderTarget; private ldr!: THREE.WebGLRenderTarget; private mips: THREE.WebGLRenderTarget[] = []; private ups: THREE.WebGLRenderTarget[] = []; private rays!: THREE.WebGLRenderTarget; private rays2!: THREE.WebGLRenderTarget;
  private down = fsMat(DOWN, { uT: { value: null }, uPx: { value: new THREE.Vector2() }, uFirst: { value: 0 }, uTh: { value: 1.05 } });
  private up = fsMat(UP, { uT: { value: null }, uB: { value: null }, uPx: { value: new THREE.Vector2() }, uMix: { value: 1 } });
  private rayM = fsMat(RAYS, { uT: { value: null }, uSun: { value: new THREE.Vector2() }, uHz: { value: new THREE.Vector3() }, uAsp: { value: 1.7 }, uFirst: { value: 1 } });
  comp = fsMat(COMP, {
    uT: { value: null }, uBloom: { value: null }, uRays: { value: null }, uSoft: { value: null }, uNoise: { value: null }, uBloomK: { value: 0.5 }, uRayK: { value: 0 }, uExpo: { value: 1 }, uUnder: { value: 0 }, uTime: { value: 0 }, uWet: { value: 0 }, uVig: { value: 0.32 }, uSat: { value: 1.08 }, uCon: { value: 0.22 }, uFlash: { value: 0 }, uAsp: { value: 1.7 },
    uRayC: { value: new THREE.Color(1, 1, 1) }, uUCol: { value: new THREE.Color() }, uLift: { value: new THREE.Color(0, 0, 0) }, uGain: { value: new THREE.Color(1, 1, 1) },
  });
  private fx = fsMat(FXAA, { uT: { value: null }, uPx: { value: new THREE.Vector2() }, uSharp: { value: 0.12 }, uN: { value: 6 } });
  private q: Quality = 'middels'; w = 1; h = 1; /** 1 = full. Senkes automatisk på trege maskiner */ dyn = 1; sceneH = 1;
  private sunV = new THREE.Vector3();
  constructor(private r: THREE.WebGLRenderer, private fs: FsPass, noise: THREE.Texture) { this.comp.uniforms.uNoise!.value = noise; }

  configure(q: Quality, w: number, h: number) {
    this.q = q; this.w = w; this.h = h; const c = CFG[q], dpr = Math.min(window.devicePixelRatio || 1, c.dpr);
    this.r.setPixelRatio(dpr); this.r.setSize(w, h); this.build();
  }
  private build() {
    const c = CFG[this.q], s = this.r.getDrawingBufferSize(new THREE.Vector2()), W = Math.max(2, Math.round(s.x * c.scale * this.dyn)), H = Math.max(2, Math.round(s.y * c.scale * this.dyn));
    this.disposeRT(); this.sceneH = H;
    // R11G11B10: halv båndbredde av RGBA16F, og mer enn nok for bildet. hoy bruker full presisjon.
    const can = floatRT(this.r), small = this.q !== 'hoy' && can === 2; const hdr: THREE.RenderTargetOptions = !can ? { type: THREE.UnsignedByteType } : small ? { type: THREE.UnsignedInt101111Type, format: THREE.RGBFormat } : { type: THREE.HalfFloatType };
    this.scene = new THREE.WebGLRenderTarget(W, H, { ...hdr, samples: c.msaa, depthBuffer: true, stencilBuffer: false, resolveDepthBuffer: false });
    this.ldr = new THREE.WebGLRenderTarget(W, H, { depthBuffer: false });
    let mw = W, mh = H; for (let i = 0; i < c.mips; i++) { mw = Math.max(2, mw >> 1); mh = Math.max(2, mh >> 1); this.mips.push(new THREE.WebGLRenderTarget(mw, mh, { ...hdr, depthBuffer: false })); if (i < c.mips - 1) this.ups.push(new THREE.WebGLRenderTarget(mw, mh, { ...hdr, depthBuffer: false })); }
    this.rays = new THREE.WebGLRenderTarget(Math.max(2, W >> 2), Math.max(2, H >> 2), { ...hdr, depthBuffer: false });
    this.rays2 = new THREE.WebGLRenderTarget(this.rays.width, this.rays.height, { ...hdr, depthBuffer: false }); this.fx.uniforms.uN!.value = c.fx;
  }
  /** Bygger strålepasset også når sola er ute av bildet */
  warm() { this.rayM.uniforms.uT!.value = this.mips[1]!.texture; this.fs.draw(this.r, this.rayM, this.rays2); }
  setDyn(d: number) { if (Math.abs(d - this.dyn) < 0.01) return; this.dyn = d; this.build(); }
  private disposeRT() { this.scene?.dispose(); this.ldr?.dispose(); this.rays?.dispose(); this.rays2?.dispose(); for (const m of this.mips) m.dispose(); for (const m of this.ups) m.dispose(); this.mips.length = 0; this.ups.length = 0; }

  finish(cam: THREE.PerspectiveCamera, keyDir: THREE.Vector3, rayK: number) {
    const r = this.r, fs = this.fs, M = this.mips, U = this.ups, d = this.down.uniforms, u = this.up.uniforms, c = this.comp.uniforms;
    let src: THREE.WebGLRenderTarget = this.scene;
    for (let i = 0; i < M.length; i++) { d.uT!.value = src.texture; d.uPx!.value.set(1 / src.width, 1 / src.height); d.uFirst!.value = i ? 0 : 1; fs.draw(r, this.down, M[i]!); src = M[i]!; }
    for (let i = M.length - 2; i >= 0; i--) { u.uT!.value = src.texture; u.uB!.value = M[i]!.texture; u.uPx!.value.set(1 / src.width, 1 / src.height); u.uMix!.value = i === 0 ? 0.85 : 0.95; fs.draw(r, this.up, U[i]!); src = U[i]!; }
    c.uBloom!.value = U[0]!.texture; c.uSoft!.value = M[1]!.texture; c.uT!.value = this.scene.texture; c.uAsp!.value = this.w / this.h;
    let k = 0;
    if (CFG[this.q].rays) {
      this.sunV.copy(keyDir).transformDirection(cam.matrixWorldInverse); const front = -this.sunV.z;
      if (front > 0.05 && rayK > 0.01) {
        const p = cam.projectionMatrix.elements, x = (this.sunV.x / front) * p[0]! * 0.5 + 0.5, y = (this.sunV.y / front) * p[5]! * 0.5 + 0.5;
        const off = Math.max(0, Math.abs(x - 0.5) - 0.5, Math.abs(y - 0.5) - 0.5); k = rayK * Math.max(0, 1 - off * 1.6) * Math.min(1, front * 2);
        if (k > 0.01) { this.rayM.uniforms.uSun!.value.set(x, y); this.sunV.set(0, 1, 0).transformDirection(cam.matrixWorldInverse); const hx = this.sunV.x / p[0]!, hy = this.sunV.y / p[5]!; this.rayM.uniforms.uHz!.value.set(2 * hx, 2 * hy, -hx - hy - this.sunV.z); this.rayM.uniforms.uAsp!.value = this.w / this.h; const ru = this.rayM.uniforms; ru.uT!.value = M[1]!.texture; ru.uFirst!.value = 1; fs.draw(r, this.rayM, this.rays2); ru.uT!.value = this.rays2.texture; ru.uFirst!.value = 0; fs.draw(r, this.rayM, this.rays); }
      }
      c.uRays!.value = this.rays.texture;
    }
    c.uRayK!.value = k;
    fs.draw(r, this.comp, this.ldr);
    this.fx.uniforms.uT!.value = this.ldr.texture; this.fx.uniforms.uPx!.value.set(1 / this.ldr.width, 1 / this.ldr.height); fs.draw(r, this.fx, null);
  }
}
