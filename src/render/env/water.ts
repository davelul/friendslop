import * as THREE from 'three';
import { fsMat, type FsPass } from './bake';
import { SPEC_GLSL } from './spectrum';
import { ROGUE_GLSL, WAVE_GLSL } from './wavecpu';
import type { Quality } from '../api';

// Hjelpekartene havet lyssettes med: høydekartet (lys gjennom bølgene), skumminnet og kopien av bildet under vannflata.

const half = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter } as const;

/** Høyden på vannet sett rett ovenfra i verdenskoordinater. To lag rundt kameraet: et tett og et som rekker langt. */
const HEIGHT = WAVE_GLSL + ROGUE_GLSL + /* glsl */`uniform vec3 uAt;
void main(){ vec2 w=uAt.xy+(vUv-.5)*uAt.z, p=w; for(int i=0;i<3;i++) p=w-waveD(p).xz; float y=waveD(p).y; if(uRh>0.) y+=rogueH(rogueS(p,0.)); gl_FragColor=vec4(y,0.,0.,1.); }`;
export const HEIGHT_GLSL = /* glsl */`
uniform highp sampler2DArray uHm; uniform vec4 uHc; uniform vec2 uHs; // midten av hvert lag, bredden av hvert lag
float hAt(vec2 w){ vec2 a=(w-uHc.xy)/uHs.x, b=(w-uHc.zw)/uHs.y; float m=max(abs(a.x),abs(a.y)), k=smoothstep(.40,.47,m); float h=0.; if(k<1.) h=textureLod(uHm,vec3(a+.5,0.),0.).r*(1.-k); if(k>0.) h+=textureLod(uHm,vec3(clamp(b,-.49,.49)+.5,1.),0.).r*k; return h; }
`;
export class Heights {
  rt: THREE.WebGLArrayRenderTarget; readonly center = new THREE.Vector4(); readonly span = new THREE.Vector2(90, 520); private mat: THREE.ShaderMaterial; private n: number;
  constructor(q: Quality, wu: Record<string, THREE.IUniform>) {
    this.n = q === 'lav' ? 96 : q === 'middels' ? 192 : 320; this.rt = new THREE.WebGLArrayRenderTarget(this.n, this.n, 2, { ...half, format: THREE.RedFormat });
    this.mat = fsMat(HEIGHT, { uW: wu.uW!, uWp: wu.uWp!, uRg: wu.uRg!, uRh: wu.uRh!, uAt: { value: new THREE.Vector3() } });
  }
  update(r: THREE.WebGLRenderer, fs: FsPass, x: number, z: number) {
    for (let i = 0; i < 2; i++) { const S = i ? this.span.y : this.span.x, t = S / this.n, cx = Math.round(x / t) * t, cz = Math.round(z / t) * t; if (i) { this.center.z = cx; this.center.w = cz; } else { this.center.x = cx; this.center.y = cz; } this.mat.uniforms.uAt!.value.set(cx, cz, S); fs.draw(r, this.mat, this.rt, i); }
    r.setRenderTarget(null);
  }
  dispose() { this.rt.dispose(); this.mat.dispose(); }
}

/**
 * Skummet husker. Der flata presses sammen på en kam bryter den og legger igjen skum, vinden drar det fremover, og så løses det opp.
 * R skum på flata, G luftbobler under den, BA hvor langt mønsteret er dratt med strømmen (meter). Hvilekoordinater, så skummet rir på bølgene.
 */
const FOAM = WAVE_GLSL + ROGUE_GLSL + SPEC_GLSL + /* glsl */`
uniform sampler2D uPrev,uWisp; uniform vec2 uShift,uAt,uMain; uniform float uSize,uTexel,uDt,uEdge,uSoft,uLod,uFoamAmt,uWind,uLf; uniform vec4 uNear;
void main(){
  vec2 r=uAt+(vUv-.5)*uSize; float a=0.,b=0.,c=0.,fold=0.,lf=0.; vec2 g=vec2(0.);
  for(int i=0;i<NWAVE;i++){ vec4 w=uW[i]; float f=w.z*dot(w.xy,r)+uWp[i].x, C=cos(f), S=sin(f), k=w.w*w.z, q=k*uWp[i].y*(C+LEAN*S); a+=w.x*w.x*q; b+=w.y*w.y*q; c+=w.x*w.y*q; g-=w.xy*k*S; if(i<9) lf+=q; if(i<14) fold+=q; }
  float am=clamp(1.+fold*1.6,.45,1.9); float n0=smoothstep(uNear.z,uNear.w,length(r-uNear.xy));
  for(int i=0;i<2;i++){ vec3 u=cuv(i,r); float w=uCas[i].w*am*(i==0?n0:1.); vec4 t=textureLod(uFb,u,uLod+float(1-i)*-1.); vec3 m=cten(i,vec3(t.zw,textureLod(uFa,u,uLod).w)); a-=m.x*w; b-=m.y*w; c-=m.z*w; g+=crot(i,t.xy)*w; }
  // Minste strekk: 1 flatt, 0 har slått krøll på seg
  float tr=1.-.5*(a+b), dd=.5*(a-b), lam=tr-sqrt(dd*dd+c*c);
  vec2 perp=vec2(-uMain.y,uMain.x), pm=vec2(dot(r,perp),dot(r,uMain));
  vec4 s0=texture2D(uWisp,pm*vec2(.105,.060)), s1=texture2D(uWisp,pm*vec2(.037,.027)+.37);
  float br=smoothstep(uEdge,uEdge-uSoft,lam+(s1.g-.5)*.22)*mix(.12,1.,smoothstep(.0,1.,lf/uLf)); // bare der en stor bølge bærer kammen
  if(uRh>0.){ vec3 rs=rogueS(r,0.); float e=rs.x-(s0.g-.5)*1.1; br=max(br,sat01(uRh*rs.z*.7)*smoothstep(1.0,.35,e)*smoothstep(-.55,-.1,rs.x)*1.3); }
  // Kammen kaster vannet fremover, og skum glir litt nedover bratte flater
  vec2 vel=uMain*(uWind*(.12+.25*s1.g)+br*(.5+.9*s0.r))+perp*(s1.r-.42)*(.25+br*.5)-g*.75;
  vec2 pv=vUv+uShift-vel*uDt/uSize; vec4 p=texture2D(uPrev,pv); vec2 e=vec2(uTexel,0.);
  vec4 av=(texture2D(uPrev,pv+e.xy)+texture2D(uPrev,pv-e.xy)+texture2D(uPrev,pv+e.yx)+texture2D(uPrev,pv-e.yx))*.25;
  if(pv.x<0.||pv.y<0.||pv.x>1.||pv.y>1.){ float st=smoothstep(.62,.9,s1.g+s0.r*.2); p=av=vec4(st*.35*uFoamAmt,st*.4*uFoamAmt,0.,0.); } // nytt vann i kanten har litt gammelt skum fra før
  float src=br*(.45+1.35*s0.r+.45*s0.g)*uFoamAmt;
  float fo=mix(p.r,av.r,min(1.,uDt*.8)); fo=fo*exp(-uDt*(.16+.30*sat01(1.-fo)))-uDt*.012; fo=max(fo,0.); fo+=(1.1-min(fo,1.1))*(1.-exp(-src*uDt*2.6));
  float bu=mix(p.g,av.g,min(1.,uDt*3.5))*exp(-uDt*.21); bu+=(1.4-min(bu,1.4))*(1.-exp(-br*uFoamAmt*uDt*2.8));
  vec2 of=mix(p.ba,av.ba,min(1.,uDt*2.))*exp(-uDt*.30)-(uMain*uWind*.12-g*.35)*uDt;
  gl_FragColor=vec4(fo,bu,clamp(of,-2.5,2.5));
}`.replace('void main(){', 'float sat01(float x){ return clamp(x,0.,1.); }\nvoid main(){');
export const FOAM_GLSL = /* glsl */`
uniform sampler2D uFoA,uFoB; uniform vec4 uFoC; uniform vec2 uFoS; // nært og fjernt lag: midtpunkt og bredde
vec4 foamAt(vec2 r){ vec2 a=(r-uFoC.xy)/uFoS.x, b=(r-uFoC.zw)/uFoS.y; float k=smoothstep(.36,.47,max(abs(a.x),abs(a.y))), o=smoothstep(.49,.40,max(abs(b.x),abs(b.y))); vec4 f=vec4(0.); if(k<1.) f=textureLod(uFoA,a+.5,0.)*(1.-k); if(k>0.) f+=textureLod(uFoB,b+.5,0.)*k*o; return f; }
`;
export class Foam {
  readonly center = new THREE.Vector4(); readonly span: THREE.Vector2; private rt: THREE.WebGLRenderTarget[]; private flip = [0, 0]; private mat: THREE.ShaderMaterial; private n: number; private fresh = true; private acc = 0; private cc = new THREE.Color();
  constructor(q: Quality, u: Record<string, THREE.IUniform>, wisp: THREE.Texture) {
    this.n = q === 'lav' ? 256 : q === 'middels' ? 640 : 1280; this.span = new THREE.Vector2(q === 'lav' ? 72 : 60, 380); this.rt = Array.from({ length: 4 }, () => new THREE.WebGLRenderTarget(this.n, this.n, half));
    const f = (v = 0) => ({ value: v });
    this.mat = fsMat(FOAM, { ...pick(u, ['uW', 'uWp', 'uRg', 'uRh', 'uFa', 'uFb', 'uCas', 'uMain', 'uNear', 'uVarL']), uPrev: { value: null }, uWisp: { value: wisp }, uShift: { value: new THREE.Vector2() }, uAt: { value: new THREE.Vector2() }, uSize: f(1), uTexel: f(1 / this.n), uDt: f(), uEdge: f(0.5), uSoft: f(0.3), uLod: f(), uFoamAmt: f(1), uWind: f(1), uLf: f(0.2) });
  }
  get near() { return this.rt[this.flip[0]!]!.texture; }
  get far() { return this.rt[2 + this.flip[1]!]!.texture; }
  /** edge: hvor sammenpresset flata må være før den bryter. amt: hvor mye skum farvannet lager */
  update(r: THREE.WebGLRenderer, fs: FsPass, dt: number, x: number, z: number, edge: number, amt: number, wind: number) {
    const u = this.mat.uniforms; u.uEdge!.value = edge; u.uFoamAmt!.value = amt; u.uWind!.value = wind; u.uLf!.value = 0.02 + 1.1 * Math.sqrt(u.uVarL!.value as number);
    const go = (i: number, dt: number) => {
      const S = i ? this.span.y : this.span.x, t = S / this.n, cx = Math.round(x / t) * t, cz = Math.round(z / t) * t, ox = i ? this.center.z : this.center.x, oz = i ? this.center.w : this.center.y, k = i * 2, f = this.flip[i]!;
      u.uShift!.value.set((cx - ox) / S, (cz - oz) / S); u.uAt!.value.set(cx, cz); u.uSize!.value = S; u.uDt!.value = dt; u.uLod!.value = Math.max(0, Math.log2(t * 8)); if (i) { this.center.z = cx; this.center.w = cz; } else { this.center.x = cx; this.center.y = cz; }
      u.uPrev!.value = this.rt[k + f]!.texture; fs.draw(r, this.mat, this.rt[k + 1 - f]!); this.flip[i] = 1 - f;
    };
    if (this.fresh) { this.fresh = false; this.center.set(1e6, 1e6, 1e6, 1e6); for (let k = 0; k < 70; k++) { go(0, 0.1); go(1, 0.1); } } // havet har holdt på en stund når vi kommer
    this.acc += dt; if (dt > 0) go(0, dt); if (this.acc > 0.05) { go(1, this.acc); this.acc = 0; } r.setRenderTarget(null);
  }
  reset() { this.fresh = true; }
  dispose() { for (const t of this.rt) t.dispose(); this.mat.dispose(); }
}
export const pick = (u: Record<string, THREE.IUniform>, k: string[]) => Object.fromEntries(k.map((n) => [n, u[n]!]));

/**
 * Kopi av bildet og dybden rett før havet tegnes. Gir ekte brytning ned mot skroget og speilbilder av båter, kai, øyer og lamper.
 * Tas midt i tegningen (onBeforeRender på det innerste havnettet), så ingenting må tegnes to ganger.
 */
export class Grab {
  rt: THREE.WebGLRenderTarget | null = null; ok = false;
  constructor(private r: THREE.WebGLRenderer) {}
  size(src: THREE.WebGLRenderTarget, on: boolean) {
    this.rt?.depthTexture?.dispose(); this.rt?.dispose(); this.rt = null; this.ok = false; if (!on) return; const t = src.texture;
    this.rt = new THREE.WebGLRenderTarget(src.width, src.height, { type: t.type, format: t.format as THREE.PixelFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthTexture: new THREE.DepthTexture(src.width, src.height, THREE.UnsignedIntType) });
    this.rt.depthTexture!.minFilter = this.rt.depthTexture!.magFilter = THREE.NearestFilter; this.r.initRenderTarget(this.rt); this.ok = true;
  }
  /** src må være målet som tegnes til akkurat nå */
  take(src: THREE.WebGLRenderTarget) {
    if (!this.rt || this.r.getRenderTarget() !== src) return; type P = { __webglFramebuffer: WebGLFramebuffer; __webglMultisampledFramebuffer?: WebGLFramebuffer };
    const gl = this.r.getContext() as WebGL2RenderingContext, pr = this.r.properties as unknown as { get(o: unknown): P }, a = pr.get(src), from = src.samples > 0 && a.__webglMultisampledFramebuffer ? a.__webglMultisampledFramebuffer : a.__webglFramebuffer;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, from); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, pr.get(this.rt).__webglFramebuffer);
    gl.blitFramebuffer(0, 0, src.width, src.height, 0, 0, src.width, src.height, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, from);
  }
}
