import * as THREE from 'three';
import { fsMat, type FsPass } from './bake';

/**
 * Levende felt rundt båten: ringer og kjølvann (bølgelikning) og skum som blir liggende på vannet.
 * R høyde, G forrige høyde, B skum, A luftbobler under flata. Ligger i hvilekoordinater, så skummet rir på bølgene.
 */
const FRAG = /* glsl */`
uniform sampler2D uPrev; uniform vec2 uShift,uCenter; uniform float uSize,uTexel,uDt,uSpeed,uThr,uAct,uHeave,uFoamLife; uniform vec4 uBoat,uBoatP; uniform vec2 uHull; uniform vec4 uSt[8]; uniform vec4 uStK[8];
uniform sampler2D uFoamTex;
vec2 loc(vec2 w, vec4 b){ vec2 d=w-b.xy; return vec2(d.x*b.z-d.y*b.w, d.x*b.w+d.y*b.z); }
float hw(float z){ float u=clamp(z/uHull.x,-1.,1.); return uHull.y*(u>0.?1.-.14*u*u:sqrt(max(0.,1.-pow(-u,2.6)))); }
float mask(vec2 l){ float e=smoothstep(uHull.x+.12,uHull.x-.2,abs(l.y)); return e*smoothstep(.14,-.22,abs(l.x)-hw(l.y)); }
void main(){
  vec2 uv=vUv+uShift; vec4 c=texture2D(uPrev,uv); vec2 e=vec2(uTexel,0.);
  vec4 l=texture2D(uPrev,uv-e.xy),r=texture2D(uPrev,uv+e.xy),d=texture2D(uPrev,uv-e.yx),u=texture2D(uPrev,uv+e.yx);
  vec2 q=abs(vUv-.5)*2.; float edge=smoothstep(1.,.9,max(q.x,q.y)); if(uv.x<0.||uv.y<0.||uv.x>1.||uv.y>1.) c=l=r=d=u=vec4(0.);
  float avg=(l.r+r.r+d.r+u.r)*.25; float h=2.*c.r-c.g+(avg-c.r)*.46; h=mix(h,avg,.012)*.9915;
  float prev=c.r;
  float fo=mix(c.b,(l.b+r.b+d.b+u.b)*.25,.035)*exp(-uDt/uFoamLife)-uDt*.02, ae=mix(c.a,(l.a+r.a+d.a+u.a)*.25,.08)*exp(-uDt/3.2);
  vec2 w=uCenter+(vUv-.5)*uSize;
  if(uAct>.5){ vec2 L=loc(w,uBoat), Lp=loc(w,uBoatP); float m=mask(L), mp=mask(Lp);
    h+=(mp-m)*.42*uAct; h-=m*clamp(uHeave,-3.,3.)*uDt*.3;
    float sp=clamp(uSpeed/6.,0.,1.4), n=texture2D(uFoamTex,w*.21).b;
    float sd=abs(L.x)-hw(L.y); float ring=smoothstep(.42,.0,abs(sd-.08))*step(abs(L.y),uHull.x+.2);
    float bow=smoothstep(.1,-uHull.x,L.y);
    fo+=ring*uDt*(.22+abs(uHeave)*.5+sp*(1.2+4.5*bow))*(.4+n*1.2);
    float bz=L.y-uHull.x; float wash=smoothstep(uHull.y*.75,.1,abs(L.x))*smoothstep(-.3,.1,bz)*smoothstep(1.4+sp*1.5,.2,bz);
    float pw=abs(uThr)*(.4+sp); fo+=wash*uDt*(sp*4.6+abs(uThr)*2.)*(.3+n*1.4); ae+=wash*uDt*(pw*8.); h+=wash*(n-.5)*uDt*pw*3.; }
  for(int i=0;i<8;i++){ vec4 s=uSt[i]; if(s.w<=0.) continue; float D=length(w-s.xy)/s.z; if(D<3.){ float n=texture2D(uFoamTex,w*.33+float(i)*.17).b; h-=uStK[i].x*exp(-D*D*2.2)*(1.-D*D*.9); fo+=uStK[i].y*smoothstep(1.5,.35,D+(n-.5)*1.1); ae+=uStK[i].y*1.3*smoothstep(1.3,0.,D); } }
  gl_FragColor=vec4(clamp(h,-1.5,1.5)*edge,prev*edge,clamp(fo,0.,1.6)*edge,clamp(ae,0.,1.5)*edge);
}`;

export class Field {
  private a: THREE.WebGLRenderTarget; private b: THREE.WebGLRenderTarget; mat: THREE.ShaderMaterial; readonly size: number; readonly n: number;
  center = new THREE.Vector2(); private acc = 0; private cc = new THREE.Color(); private fresh = true; private queue: { x: number; z: number; r: number; h: number; f: number }[] = [];
  private pool: { x: number; z: number; r: number; h: number; f: number }[] = [];
  constructor(n: number, size: number, foam: THREE.Texture) {
    this.n = n; this.size = size;
    const o: THREE.RenderTargetOptions = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    this.a = new THREE.WebGLRenderTarget(n, n, o); this.b = new THREE.WebGLRenderTarget(n, n, o);
    this.mat = fsMat(FRAG, {
      uPrev: { value: null }, uShift: { value: new THREE.Vector2() }, uCenter: { value: this.center }, uSize: { value: size }, uTexel: { value: 1 / n }, uDt: { value: 1 / 60 }, uSpeed: { value: 0 }, uThr: { value: 0 }, uAct: { value: 0 }, uHeave: { value: 0 }, uFoamLife: { value: 7 },
      uBoat: { value: new THREE.Vector4(0, 0, 1, 0) }, uBoatP: { value: new THREE.Vector4(0, 0, 1, 0) }, uHull: { value: new THREE.Vector2(1.8, 0.9) }, uFoamTex: { value: foam },
      uSt: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) }, uStK: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) },
    });
  }
  get texture() { return this.a.texture; }
  dispose() { this.a.dispose(); this.b.dispose(); this.mat.dispose(); }
  /** Slag i vannet i hvilekoordinater. h: dybde på gropa, f: skum */
  stamp(x: number, z: number, r: number, h: number, f: number) { if (this.queue.length > 24) return; const s = this.pool.pop() ?? { x: 0, z: 0, r: 0, h: 0, f: 0 }; s.x = x; s.z = z; s.r = r; s.h = h; s.f = f; this.queue.push(s); }

  step(r: THREE.WebGLRenderer, fs: FsPass, dt: number, bx: number, bz: number, cos: number, sin: number, active: boolean, speed: number, throttle: number, heave: number) {
    const u = this.mat.uniforms, texel = this.size / this.n;
    if (this.fresh) { this.fresh = false; r.getClearColor(this.cc); const al = r.getClearAlpha(); r.setClearColor(0x000000, 0); r.setRenderTarget(this.a); r.clearColor(); r.setRenderTarget(this.b); r.clearColor(); r.setClearColor(this.cc, al); this.center.set(Math.round(bx / texel) * texel, Math.round(bz / texel) * texel); u.uBoat!.value.set(bx, bz, cos, sin); }
    this.acc = Math.min(this.acc + dt, 3 / 60);
    const steps = Math.floor(this.acc * 60 + 0.05); if (steps <= 0) return; this.acc -= steps / 60;
    const old = u.uBoat!.value as THREE.Vector4, prev = u.uBoatP!.value as THREE.Vector4, ox = old.x, oz = old.y, oc = old.z, os = old.w;
    const jump = Math.hypot(bx - ox, bz - oz) > 3;
    u.uSpeed!.value = speed; u.uThr!.value = throttle; u.uHeave!.value = heave;
    for (let i = 0; i < steps; i++) {
      const k = (i + 1) / steps; prev.copy(old);
      if (jump) { old.set(bx, bz, cos, sin); prev.copy(old); } else old.set(ox + (bx - ox) * k, oz + (bz - oz) * k, oc + (cos - oc) * k, os + (sin - os) * k);
      u.uAct!.value = active ? 1 : 0;
      const cx = Math.round(old.x / texel) * texel, cz = Math.round(old.y / texel) * texel;
      u.uShift!.value.set((cx - this.center.x) / this.size, (cz - this.center.y) / this.size); this.center.set(cx, cz);
      const st = u.uSt!.value as THREE.Vector4[], sk = u.uStK!.value as THREE.Vector4[];
      for (let j = 0; j < 8; j++) { const q = this.queue.pop(); if (q) { st[j]!.set(q.x, q.z, Math.max(q.r, texel * 1.3), 1); sk[j]!.set(q.h, q.f, 0, 0); this.pool.push(q); } else st[j]!.w = 0; }
      u.uPrev!.value = this.a.texture; fs.draw(r, this.mat, this.b); const t = this.a; this.a = this.b; this.b = t;
    }
    r.setRenderTarget(null);
  }
}
