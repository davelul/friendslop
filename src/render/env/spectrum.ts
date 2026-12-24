import * as THREE from 'three';
import { fsMat, NOISE_GLSL, type FsPass } from './bake';
import type { Quality } from '../api';

/**
 * Den levende småsjøen: tre felt med ekte bølgespektrum, regnet ut på skjermkortet med FFT hver bilderute.
 * Hver bølge går med sin egen fart, så kammene møtes, spisser seg og forsvinner. Ingen teksturer som glir.
 *   0: 3-20 m (bare et stykke fra båten, ellers ville ting sett ut til å sveve)   1: 0,6-3 m   2: under 0,6 m (glans og flak)
 * uFa = (Dx, høyde, Dz, dDx/dz), uFb = (dh/dx, dh/dz, dDx/dx, dDz/dz). Ett lag per felt, i feltets egen, vridde akse.
 */
const TILE = [59.3, 13.1, 2.87], BAND: [number, number][] = [[3.2, 21], [0.6, 3.2], [0.03, 0.6]], TURN = [0, 0.62, -1.13];
/** Stigning (rms) i hvert felt ved sjøgang 1 og vind 1, spredning rundt vinden (høy = samlet), og hvor spisse kammene er. */
const STEEP = [0.185, 0.165, 0.10], FOCUS = [3.5, 1.6, 0.8], CHOP = [1.25, 1.35, 1.1];
const PERIOD = 400; // alt gjentar seg etter så mange sekunder, så regnestykket aldri mister presisjon

const COMMON = /* glsl */`
uniform float uN; uniform vec3 uTile;
const float TAU=6.28318530718;
ivec3 cell(){ ivec2 p=ivec2(gl_FragCoord.xy); int n=int(uN); return ivec3(p.x%n,p.y,p.x/n); }
vec2 kOf(ivec2 c, float L){ int n=int(uN); return vec2(c.x<n/2?c.x:c.x-n, c.y<n/2?c.y:c.y-n)*TAU/L; }`;
const INIT = NOISE_GLSL + COMMON + /* glsl */`
uniform vec4 uBand[3]; uniform vec3 uFocus,uNorm; uniform float uSeed;
float P(vec2 k, int i){ float l=length(k); vec4 b=uBand[i]; if(l<1e-4) return 0.; float w=smoothstep(b.x*.85,b.x*1.18,l)*smoothstep(b.y*1.15,b.y*.8,l); float c=max(.5+.5*dot(k/l,b.zw),1e-6), q=l*l; return w/(q*q)*(i>0?b.x/l:1.)*(pow(c,2.*uFocus[i])+.02); } // de to minste feltene har lite av det aller fineste, så flata får store, rolige former // c må aldri bli negativ: én NaN her blir til et helt hav av NaN etter FFT
vec2 g(ivec2 c, int i){ vec2 u=max(h22(vec2(c),uSeed+float(i)*7.),vec2(1e-6,0.)); return sqrt(-log(u.x))*vec2(cos(TAU*u.y),sin(TAU*u.y)); }
void main(){ ivec3 c=cell(); int n=int(uN); vec2 k=kOf(c.xy,uTile[c.z]); ivec2 m=ivec2((n-c.x)%n,(n-c.y)%n); 
  if(c.x==n/2||c.y==n/2){ gl_FragColor=vec4(0.); return; }
  gl_FragColor=vec4(g(c.xy,c.z)*sqrt(P(k,c.z)),g(m,c.z)*sqrt(P(-k,c.z))*vec2(1.,-1.))*uNorm[c.z]; }`;
// Åtte virkelige felt pakket som fire komplekse
const EVOLVE = COMMON + /* glsl */`
layout(location=1) out highp vec4 fragB; uniform sampler2D uH0; uniform float uTime; uniform vec3 uChop;
vec2 mul(vec2 a, vec2 b){ return vec2(a.x*b.x-a.y*b.y,a.x*b.y+a.y*b.x); }
void main(){ ivec3 c=cell(); vec2 k=kOf(c.xy,uTile[c.z]); float l=max(length(k),1e-4); vec4 h=texelFetch(uH0,ivec2(gl_FragCoord.xy),0);
  float w0=TAU/${PERIOD.toFixed(1)}, om=floor(sqrt(9.81*l)*.86/w0+.5)*w0, a=mod(om*uTime,TAU); vec2 e=vec2(cos(a),sin(a));
  vec2 H=mul(h.xy,vec2(e.x,-e.y))+mul(h.zw,e), iH=vec2(-H.y,H.x), d=k/l*uChop[c.z];
  vec2 Dx=iH*d.x, Dz=iH*d.y, xz=-H*d.x*k.y, gx=iH*k.x, gz=iH*k.y, xx=-H*d.x*k.x, zz=-H*d.y*k.y;
  gl_FragColor=vec4(Dx+vec2(-H.y,H.x),Dz+vec2(-xz.y,xz.x)); fragB=vec4(gx+vec2(-gz.y,gz.x),xx+vec2(-zz.y,zz.x)); }`;
// Stockham: hver runde slår sammen uR delrekker. Alle feltene ligger ved siden av hverandre og tas i samme slengen.
const FFT = COMMON + /* glsl */`
layout(location=1) out highp vec4 fragB; uniform sampler2D uA,uB; uniform int uNs,uR; uniform bool uCol;
vec4 rot(vec4 v, vec2 e){ return vec4(v.x*e.x-v.y*e.y,v.x*e.y+v.y*e.x,v.z*e.x-v.w*e.y,v.z*e.y+v.w*e.x); }
void main(){ ivec2 p=ivec2(gl_FragCoord.xy); int n=int(uN), base=uCol?0:(p.x/n)*n, o=uCol?p.y:p.x%n, M=uNs*uR, rem=o%M, j=(o/M)*uNs+rem%uNs, st=n/uR; float th=TAU*float(rem)/float(M);
  vec4 a=vec4(0.),b=vec4(0.); for(int q=0;q<uR;q++){ int i=j+q*st; ivec2 s=uCol?ivec2(p.x,i):ivec2(base+i,p.y); float t=th*float(q); vec2 e=vec2(cos(t),sin(t)); a+=rot(texelFetch(uA,s,0),e); b+=rot(texelFetch(uB,s,0),e); }
  gl_FragColor=a; fragB=b; }`;
const PICK = /* glsl */`uniform sampler2D uT; uniform int uLayer,uSize; void main(){ gl_FragColor=texelFetch(uT,ivec2(gl_FragCoord.xy)+ivec2(uLayer*uSize,0),0); }`;

/** Oppslag i feltene. uCas = (cos, sin, 1/flisbredde, høyde) per felt. */
export const SPEC_GLSL = /* glsl */`
uniform highp sampler2DArray uFa,uFb; uniform vec4 uCas[3];
vec3 cuv(int i, vec2 r){ vec4 c=uCas[i]; return vec3(vec2(r.x*c.x+r.y*c.y,r.y*c.x-r.x*c.y)*c.z,float(i)); }
vec2 crot(int i, vec2 v){ vec4 c=uCas[i]; return vec2(v.x*c.x-v.y*c.y,v.x*c.y+v.y*c.x); }
vec3 cten(int i, vec3 m){ vec4 c=uCas[i]; float cc=c.x*c.x,ss=c.y*c.y,cs=c.x*c.y; return vec3(cc*m.x-2.*cs*m.z+ss*m.y,ss*m.x+2.*cs*m.z+cc*m.y,cs*(m.x-m.y)+(cc-ss)*m.z); } // (xx, zz, xz)
`;

const SIZE: Record<Quality, number> = { lav: 64, middels: 128, hoy: 256 };

export class Spectrum {
  readonly n: number; readonly tex: { a: THREE.Texture; b: THREE.Texture }; readonly tile = TILE; /** cos, sin, 1/flis, høyde */ readonly cas = TILE.map((L, i) => new THREE.Vector4(Math.cos(TURN[i]!), Math.sin(TURN[i]!), 1 / L, 0));
  /** stigningen i hvert felt i annen, og det høyeste bølgetallet rutenettet får med seg */ readonly varians = new THREE.Vector3(...(STEEP.map((s) => s * s) as [number, number, number])); readonly topp = new THREE.Vector3();
  private h0: THREE.WebGLRenderTarget; private pp: THREE.WebGLRenderTarget[]; private out: THREE.WebGLArrayRenderTarget[]; private init: THREE.ShaderMaterial; private evo: THREE.ShaderMaterial; private fft: THREE.ShaderMaterial; private pick: THREE.ShaderMaterial; private stale = true; private rounds: number[] = [];
  constructor(r: THREE.WebGLRenderer, q: Quality) {
    const N = (this.n = SIZE[q]), full = r.extensions.has('EXT_color_buffer_float') && !!r.getContext().getExtension('EXT_color_buffer_float'), near = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false, generateMipmaps: false, type: full ? THREE.FloatType : THREE.HalfFloatType } as const;
    this.h0 = new THREE.WebGLRenderTarget(N * 3, N, near); this.pp = [0, 1].map(() => new THREE.WebGLRenderTarget(N * 3, N, { ...near, count: 2 }));
    this.out = [0, 1].map(() => new THREE.WebGLArrayRenderTarget(N, N, 3, { type: THREE.HalfFloatType, depthBuffer: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: q === 'hoy' ? Math.min(16, r.capabilities.getMaxAnisotropy()) : q === 'middels' ? 2 : 1 }));
    this.tex = { a: this.out[0]!.texture, b: this.out[1]!.texture };
    const c = { uN: { value: N }, uTile: { value: new THREE.Vector3(...TILE as [number, number, number]) } };
    this.init = fsMat(INIT, { ...c, uBand: { value: TILE.map(() => new THREE.Vector4()) }, uFocus: { value: new THREE.Vector3(...FOCUS as [number, number, number]) }, uNorm: { value: new THREE.Vector3(1, 1, 1) }, uSeed: { value: 1 } });
    this.evo = fsMat(EVOLVE, { ...c, uH0: { value: this.h0.texture }, uTime: { value: 0 }, uChop: { value: new THREE.Vector3(...CHOP as [number, number, number]) } });
    this.fft = fsMat(FFT, { ...c, uA: { value: null }, uB: { value: null }, uNs: { value: 1 }, uR: { value: 4 }, uCol: { value: false } });
    this.pick = fsMat(PICK, { uT: { value: null }, uLayer: { value: 0 }, uSize: { value: N } });
    let m = N; while (m > 1) { const k = m % 4 === 0 ? 4 : 2; this.rounds.push(k); m /= k; }
  }
  /** Nytt hav: vindretning og frø */
  seed(seed: number, dx: number, dz: number) {
    const u = this.init.uniforms, N = this.n, a = Math.atan2(dz, dx), T = Math.PI * 2; u.uSeed!.value = 1 + (seed % 97); this.stale = true;
    TILE.forEach((L, i) => { // regner ut hvor mye stigning rutenettet faktisk får med seg, så alle kvaliteter blir like bratte
      const [lo, hi] = BAND[i]!, x = Math.cos(a - TURN[i]!), z = Math.sin(a - TURN[i]!), kmax = Math.min(T / lo, (Math.PI * N) / L * 0.92), _ = this.topp.setComponent(i, kmax), b = (u.uBand!.value as THREE.Vector4[])[i]!.set(T / hi, kmax, x, z), ss = (p: number, q: number, v: number) => { const t = Math.min(1, Math.max(0, (v - p) / (q - p))); return t * t * (3 - 2 * t); };
      let s = 0; for (let j = -N / 2 + 1; j < N / 2; j++) for (let k = -N / 2 + 1; k < N / 2; k++) { const kx = (k * T) / L, kz = (j * T) / L, l = Math.hypot(kx, kz); if (l < b.x * 0.8 || l > b.y * 1.2) continue; const w = ss(b.x * 0.85, b.x * 1.18, l) * (1 - ss(b.y * 0.8, b.y * 1.15, l)); s += w * l ** -2 * (i ? b.x / l : 1) * (Math.pow(0.5 + (0.5 * (kx * x + kz * z)) / l, 2 * FOCUS[i]!) + 0.02); }
      (u.uNorm!.value as THREE.Vector3).setComponent(i, STEEP[i]! / Math.sqrt(2 * s)); });
  }
  update(r: THREE.WebGLRenderer, fs: FsPass, t: number) {
    if (this.stale) { this.stale = false; fs.draw(r, this.init, this.h0); }
    let [a, b] = this.pp as [THREE.WebGLRenderTarget, THREE.WebGLRenderTarget]; this.evo.uniforms.uTime!.value = t % PERIOD; fs.draw(r, this.evo, a); const u = this.fft.uniforms;
    for (const col of [false, true]) { let ns = 1; for (const R of this.rounds) { u.uA!.value = a.textures[0]; u.uB!.value = a.textures[1]; u.uNs!.value = ns; u.uR!.value = R; u.uCol!.value = col; fs.draw(r, this.fft, b); ns *= R; const x = a; a = b; b = x; } }
    const p = this.pick.uniforms; for (let k = 0; k < 2; k++) for (let i = 0; i < 3; i++) { p.uT!.value = a.textures[k]; p.uLayer!.value = i; this.out[k]!.texture.generateMipmaps = i === 2; fs.draw(r, this.pick, this.out[k]!, i); }
    r.setRenderTarget(null);
  }
  dispose() { this.h0.dispose(); for (const x of [...this.pp, ...this.out]) x.dispose(); for (const m of [this.init, this.evo, this.fft, this.pick]) m.dispose(); }
}
