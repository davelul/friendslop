// Overflatene på båtene: teksturer som males på skjermkortet første gang en båt tegnes, og ett lagdelt materiale for alt om bord.
// Alt ugjennomsiktig på en båt deler materiale, så hele skroget med utstyr er ett tegnekall.
import * as THREE from 'three';
import { once } from './kit';

/* ------------------------------------------------------------ hva ting er laget av */
export const KINDS = ['tre', 'maling', 'metall', 'jern', 'gummi', 'plast', 'tau', 'stoff', 'ende', 'is', 'glo', 'matt', 'merke'] as const;
export type Kind = (typeof KINDS)[number];
export const KI = Object.fromEntries(KINDS.map((k, i) => [k, i])) as Record<Kind, number>;
/** Meter per teksturrute, langs og på tvers. Tau: antall slag og én omkrets. */
export const PER: Record<Kind, [number, number]> = { tre: [2, 0.8], maling: [2, 0.8], metall: [1, 0.5], jern: [1, 0.5], gummi: [1, 0.5], plast: [1, 0.5], tau: [1, 1], stoff: [0.5, 0.25], ende: [0.5, 0.25], is: [0.6, 0.3], glo: [1, 1], matt: [1, 0.5], merke: [1, 1] };

const LAYERS = 7, TW = 1024, TH = 512;
const VS = 'in vec3 position; out vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }';
const NOISE = /* glsl */`precision highp float; precision highp int; in vec2 vUv; layout(location=0) out highp vec4 O; uniform sampler2D uN;
#define ss smoothstep
vec4 vn(vec2 p, vec2 per, float s){ vec2 i=floor(p), f=p-i; f=f*f*(3.-2.*f); ivec2 o=ivec2(int(s)*37,int(s)*61);
#define T(a) texelFetch(uN,(ivec2(mod(i+a,per))+o)&255,0)
  return mix(mix(T(vec2(0,0)),T(vec2(1,0)),f.x),mix(T(vec2(0,1)),T(vec2(1,1)),f.x),f.y); }
vec4 fb(vec2 q, vec2 per, float s){ return (vn(q*per,per,s)*8.+vn(q*per*2.,per*2.,s+1.)*4.+vn(q*per*4.,per*4.,s+2.)*2.+vn(q*per*8.,per*8.,s+3.))/15.; }
`;
// Først høyde og felter. Årringer er nivålinjer i et støyfelt som er dyttet rundt kvister, så linjene bøyer av slik de skal.
const FIELD = NOISE + /* glsl */`
#if LAG<2
float ring(vec2 q, out float core, out float am){
  vec4 a=fb(q,vec2(2.,4.),1.), b=fb(q,vec2(5.,16.),7.); float f=q.y*22.+(a.r-.5)*7.+(b.b-.5)*.9; core=0.;
  for(int i=0;i<6;i++){ vec4 r=texelFetch(uN,ivec2(i*7+3,91),0), r2=texelFetch(uN,ivec2(i*5+2,17),0); vec2 d=(fract(q-r.xy+.5)-.5)*vec2(2.,.8)*vec2(.42,1.); float l=length(d), z=.6+r.z*.9; f+=(r.w>.5?1.:-1.)*3.4*z*exp(-l*l/(.0011*z*z)); core=max(core,ss(.0125*z,.006*z,l)); }
  float t=fract(f); am=ss(.36,.66,b.r); return ss(.30,.93,t)*(1.-ss(.95,1.,t)); }
#endif
void main(){ vec2 q=vUv; float h=0.,tone=.5,chip=.5,hue=.5;
#if LAG==0
  { float core,am,l=ring(q,core,am); vec4 lo=fb(q,vec2(3.,5.),21.), st=fb(q,vec2(4.,28.),25.), fi=vn(q*vec2(20.,256.),vec2(20.,256.),31.)*.6+vn(q*vec2(48.,256.),vec2(48.,256.),32.)*.4;
    vec4 cr=fb(q,vec2(3.,30.),41.), cm=fb(q,vec2(6.,9.),45.); float crack=ss(.030,.004,abs(cr.r-.5))*ss(.57,.68,cm.r);
    h=-l*(.25+.75*am)*.55+(fi.r-.5)*.30+(st.g-.5)*.5-crack*2.2-core*.35;
    tone=.5+(lo.r-.5)*.62+(st.r-.5)*.42-l*am*.23-crack*.34-core*.26+(fi.g-.5)*.12; chip=fb(q,vec2(9.,14.),51.).r*.6+st.b*.4; hue=lo.b*.6+st.b*.4+core*.2; }
#elif LAG==1
  { float core,am,l=ring(q,core,am); vec4 lo=fb(q,vec2(3.,3.),61.), br=vn(q*vec2(5.,120.),vec2(5.,120.),65.)*.55+vn(q*vec2(11.,230.),vec2(11.,230.),66.)*.45, th=fb(q,vec2(6.,8.),67.);
    vec4 cr=fb(q,vec2(4.,40.),71.); float crack=ss(.020,.0,abs(cr.r-.5))*ss(.50,.62,th.b);
    vec4 c1=fb(q,vec2(7.,9.),75.), c2=fb(q,vec2(13.,34.),81.); chip=c1.r*.62+c2.r*.38-l*am*.045-crack*.05;
    h=(br.r-.5)*.42+(th.r-.5)*.9-crack*.7; tone=.5+(lo.r-.5)*.60+(br.g-.5)*.16+(th.g-.5)*.25-crack*.22; hue=lo.b; }
#elif LAG==2
  { vec4 lo=fb(q,vec2(6.,3.),101.), hi=fb(q,vec2(48.,24.),105.); vec2 s1=vec2(q.x*4.+q.y*2.,q.y*128.+q.x*64.), s2=vec2(q.x*6.-q.y*2.,q.y*96.-q.x*96.);
    float sc=ss(.80,.93,vn(s1,vec2(2.,64.),109.).r)+ss(.82,.94,vn(s2,vec2(2.,96.),110.).g); float pit=ss(.60,.72,hi.g);
    h=(hi.r-.5)*.6+(lo.r-.5)*1.1-pit*.7-sc*.3; tone=.5+(lo.g-.5)*.65+(hi.b-.5)*.25+sc*.16-pit*.12; chip=lo.b*.55+fb(q,vec2(26.,13.),115.).r*.45; hue=lo.r; }
#elif LAG==3
  { float ph=q.y*3.+q.x*3.*4., t=fract(ph), id=floor(ph); float bmp=sqrt(max(0.,1.-pow(2.*t-1.,2.))); float fz=vn(vec2(q.x*24.*4.-q.y*8.,q.y*40.+q.x*160.),vec2(8.,40.),121.).r;
    h=bmp*5.+(fz-.5)*1.3; tone=.30+.30*bmp+(fz-.5)*.34+(fb(q,vec2(4.,2.),125.).r-.5)*.3; chip=fb(q,vec2(16.,8.),127.).r; hue=fz; }
#elif LAG==4
  { vec4 lo=fb(q,vec2(4.,2.),131.), md=fb(q,vec2(14.,7.),135.), hi=vn(q*vec2(160.,80.),vec2(160.,80.),139.); float sp=ss(.86,.95,vn(q*vec2(90.,45.),vec2(90.,45.),140.).g);
    h=(hi.r-.5)*.22+(md.r-.5)*.5; tone=.5+(lo.r-.5)*.62+(md.g-.5)*.34-sp*.12; chip=lo.g*.5+md.b*.5; hue=lo.b; }
#elif LAG==5
  { vec2 d=(q-vec2(.5,.12))*vec2(.5,.25)*(1.+.12*(fb(q,vec2(6.,3.),141.).r-.5)); float r=length(d), an=atan(d.y,d.x); float t=fract(r*105.); float l=ss(.35,.92,t)*(1.-ss(.94,1.,t)); float cr=ss(.10,.0,abs(vn(vec2(an*9.,r*14.),vec2(256.),145.).r-.5))*ss(.4,.7,vn(vec2(an*5.,3.),vec2(256.),146.).g);
    h=-l*.6-cr*1.6; tone=.46-l*.20-cr*.30+(fb(q,vec2(8.,4.),147.).g-.5)*.4; hue=.5; chip=.5; }
#else
  { vec2 w=q*vec2(128.,64.); float a=sin(w.x*3.14159)*sin(w.x*3.14159), b=sin(w.y*3.14159)*sin(w.y*3.14159); float ov=mod(floor(w.x)+floor(w.y),2.); vec4 lo=fb(q,vec2(4.,2.),151.); h=mix(a,b,ov)*1.2+(lo.r-.5)*3.; tone=.42+mix(a,b,ov)*.16+(lo.g-.5)*.5; chip=lo.b; hue=lo.r; }
#endif
  O=vec4(h,tone,chip,hue); }`;
// Så normaler, hulrom og endelige masker. Høyden er i millimeter.
const PACK = NOISE + /* glsl */`uniform sampler2D uH; uniform vec2 uMm; uniform float uOut;
void main(){ vec2 px=1./vec2(textureSize(uH,0)); vec4 c=texture(uH,vUv); float l=texture(uH,vUv-vec2(px.x,0.)).r, r=texture(uH,vUv+vec2(px.x,0.)).r, d=texture(uH,vUv-vec2(0.,px.y)).r, u=texture(uH,vUv+vec2(0.,px.y)).r;
  float bl=textureLod(uH,vUv,3.5).r*.6+textureLod(uH,vUv,5.).r*.4, cav=clamp(.5+(c.r-bl)*.30,0.,1.);
  if(uOut<.5) O=vec4(sqrt(clamp(c.g,0.,1.)),c.b,c.a,cav);
  else { vec3 n=normalize(vec3((l-r)/(2.*uMm.x),(d-u)/(2.*uMm.y),1.)); O=vec4(n.xy*.5+.5,cav,1.); } }`;

interface Sheets { a: THREE.WebGLArrayRenderTarget; n: THREE.WebGLArrayRenderTarget; begun: boolean; done: boolean; ms: number }
const sheets = () => once<Sheets>('baat:ark', () => {
  const mk = () => { const t = new THREE.WebGLArrayRenderTarget(TW, TH, LAYERS, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping }); t.texture.anisotropy = 8; return t; };
  return { a: mk(), n: mk(), begun: false, done: false, ms: 0 };
});
/** Maler arkene med spillets egen renderer. Først nøytrale ark på stedet, så de ekte så snart skjermkortet har oversatt programmene. Å vente på dem midt i et bilde ga over et sekunds stans. */
export async function paintSheets(r: THREE.WebGLRenderer) {
  const s = sheets(); if (s.begun) return; s.begun = true;
  const mk = (f: string, u: Record<string, THREE.IUniform> = {}, defines: Record<string, number> = {}) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: 'precision highp float;' + VS, fragmentShader: f, uniforms: u, defines, depthTest: false, depthWrite: false, toneMapped: false });
  const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const q = new THREE.Mesh<THREE.BufferGeometry, THREE.Material>(tri), sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); q.frustumCulled = false; sc.add(q);
  // Alt settes tilbake etterpå, for første runde kommer midt i spillets eget bilde
  const guard = (f: () => void) => { const old = r.getRenderTarget(), face = r.getActiveCubeFace(), mip = r.getActiveMipmapLevel(), ac = r.autoClear, sh = r.shadowMap.autoUpdate, ir = r.info.autoReset; r.autoClear = false; r.shadowMap.autoUpdate = false; r.info.autoReset = false; f(); r.setRenderTarget(old, face, mip); r.autoClear = ac; r.shadowMap.autoUpdate = sh; r.info.autoReset = ir; };
  const pass = (m: THREE.Material, t: THREE.WebGLRenderTarget, i = 0) => { q.material = m; r.setRenderTarget(t, i); r.render(sc, cam); };
  const flat = mk('precision highp float; layout(location=0) out highp vec4 O; uniform vec4 uC; void main(){ O=uC; }', { uC: { value: new THREE.Vector4() } }); guard(() => { for (let i = 0; i < LAYERS; i++) { flat.uniforms.uC!.value.set(0.7, 0.5, 0.5, 0.5); pass(flat, s.a, i); flat.uniforms.uC!.value.set(0.5, 0.5, 0.5, 1); pass(flat, s.n, i); } });
  await new Promise((f) => setTimeout(f)); // ut av bildet som tegnes nå
  const seed = new Uint8Array(256 * 256 * 4); let x = 0x2545f491; for (let i = 0; i < seed.length; i++) { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; seed[i] = x & 255; }
  const N = new THREE.DataTexture(seed, 256, 256), uN = { value: N }; N.needsUpdate = true;
  const H = new THREE.WebGLRenderTarget(TW, TH, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping });
  const fm = Array.from({ length: LAYERS }, (_, i) => mk(FIELD, { uN }, { LAG: i })), pm = mk(PACK, { uN, uH: { value: H.texture }, uMm: { value: new THREE.Vector2() }, uOut: { value: 0 } });
  const alle = new THREE.Scene(); for (const m of [...fm, pm]) alle.add(new THREE.Mesh(tri, m)); let klar: Promise<unknown> = Promise.resolve(); guard(() => { r.setRenderTarget(H); klar = r.compileAsync(alle, cam); }); await klar;
  const t0 = performance.now(), mm: [number, number][] = [[2000, 800], [2000, 800], [1000, 500], [260, 60], [1000, 500], [500, 250], [500, 250]];
  guard(() => { for (let i = 0; i < LAYERS; i++) { pass(fm[i]!, H); pm.uniforms.uMm!.value.set(mm[i]![0] / TW, mm[i]![1] / TH); pm.uniforms.uOut!.value = 0; pass(pm, s.a, i); pm.uniforms.uOut!.value = 1; pass(pm, s.n, i); } });
  s.done = true; s.ms = performance.now() - t0; for (const o of [H, N, pm, flat, tri, ...fm]) o.dispose();
}
export const sheetMs = () => sheets().ms;
const hook = (r: THREE.WebGLRenderer) => { if (!sheets().begun) void paintSheets(r); };
/** Alle mesher med båtmaterialet må gjennom her, så arkene er malt før første bruk. */
export const inked = <T extends THREE.Mesh>(m: T): T => { m.onBeforeRender = hook as THREE.Mesh['onBeforeRender']; return m; };

/* ------------------------------------------------------------ materialet */
export interface BoatU { uVol: THREE.IUniform; uVLo: THREE.IUniform; uVSz: THREE.IUniform; uInv: { value: THREE.Matrix4 }; uWet: THREE.IUniform; uT: THREE.IUniform; uDew: THREE.IUniform; uBounce: { value: THREE.Color }; uTxt: THREE.IUniform; uIn: { value: THREE.Vector4 } }
const blank = () => once('baat:tomvol', () => { const t = new THREE.Data3DTexture(new Uint8Array([127, 127, 127, 255]), 1, 1, 1); t.needsUpdate = true; return t; });
const blankT = () => once('baat:tomtxt', () => { const t = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); t.needsUpdate = true; return t; });
export const boatU = (): BoatU => ({ uVol: { value: blank() }, uVLo: { value: new THREE.Vector3() }, uVSz: { value: new THREE.Vector3(1, 1, 1) }, uInv: { value: new THREE.Matrix4() }, uWet: { value: -9 }, uT: { value: 0 }, uDew: { value: 0 }, uBounce: { value: new THREE.Color(0.5, 0.33, 0.19) }, uTxt: { value: blankT() }, uIn: { value: new THREE.Vector4(-9, 9, 0, 0) } });

const VPARS = /* glsl */`attribute vec4 aC, aM; uniform mat4 uInv; varying vec4 vC, vM; varying vec3 vL, vNL; varying vec2 vT;`;
const VMAIN = /* glsl */`#include <begin_vertex>
  { mat4 bm = uInv * modelMatrix;
  #ifdef USE_INSTANCING
    bm = bm * instanceMatrix;
  #endif
    vL = (bm * vec4(position, 1.)).xyz; vNL = mat3(bm) * normal; vC = aC; vM = aM; vT = uv;
  }`;
const FPARS = /* glsl */`uniform sampler2DArray uA, uB; uniform sampler3D uVol; uniform sampler2D uTxt; uniform vec3 uVLo, uVSz, uBounce; uniform float uWet, uT, uDew; uniform vec4 uIn; uniform mat4 uInv; varying vec4 vC, vM; varying vec3 vL, vNL; varying vec2 vT;
  vec4 volAt(vec3 p){ return texture(uVol, (p - uVLo) / uVSz); }
  float visOf(vec4 v, vec3 n){ return clamp(v.a + 2. * dot(v.rgb - .498, n), 0., 1.); }
  float bRough, bMetal, bVis, bA, bUp, bRef, bGlow; vec2 bN; vec3 bEmi, bTr;
  vec3 lin(vec3 c){ return c * c * (c * .305306 + .682171) + c * .012523; }`;
// Skyggekanter med faste prøver i stedet for støy: spillets eget filter gir prikker på flater man står en halv meter fra.
const FSKY = /* glsl */`#include <shadowmap_pars_fragment>
#if defined( USE_SHADOWMAP ) && defined( SHADOWMAP_TYPE_PCF )
  float mykSkygge(sampler2DShadow m, vec2 sz, float k, float bias, float rad, vec4 q){ q.xyz /= q.w;
    #ifdef USE_REVERSED_DEPTH_BUFFER
      q.z -= bias;
    #else
      q.z += bias;
    #endif
    bool ut = q.x < 0. || q.x > 1. || q.y < 0. || q.y > 1. || q.z > 1.; float s = 0.; for (int i = 0; i < 12; i++) { float r = sqrt((float(i) + .5) / 12.), t = float(i) * 2.39996; s += textureLod(m, vec3(q.xy + vec2(cos(t), sin(t)) * r * rad * 1.15 / sz, q.z), 0.); } return ut ? 1. : mix(1., s / 12., k); }
  #define getShadow mykSkygge
#endif`;
const FMAIN = /* glsl */`
  { int K = int(vM.x + .5); vec3 nl = normalize(vNL), p = vL; float wear = vM.y / 255., edge = vM.z / 255.; int fl = int(vM.w + .5); bool ute = (fl & 1) == 1;
    const float LAY[13] = float[13](0.,1.,2.,2.,4.,4.,3.,6.,5.,4.,4.,4.,1.); const vec2 PM[13] = vec2[13](vec2(2.,.8),vec2(2.,.8),vec2(1.,.5),vec2(1.,.5),vec2(1.,.5),vec2(1.,.5),vec2(.26,.06),vec2(.5,.25),vec2(.5,.25),vec2(.6,.3),vec2(1.,1.),vec2(1.,.5),vec2(2.,.8));
    vec2 uvT = vT;
    #ifdef MERKE
      uvT = vec2(p.z * .5 + p.x * .5, p.y * 1.25 + .31);
    #endif
    vec4 A = texture(uA, vec3(uvT, LAY[K])), B = texture(uB, vec3(uvT, LAY[K])); float tone = A.r * A.r, cav = B.b;
    vec4 mc = texture(uA, vec3(p.z * .31 + p.x * .17 + .1, p.y * .43 + p.x * .29, 4.)); float mac = mc.r * mc.r, mac2 = mc.b; vec4 md = texture(uA, vec3(p.z * 1.3 + p.y * .7, p.x * 1.7 - p.y * 1.1, 4.));
    // Lys utenfra, regnet i et rutenett for hele båten
    vec4 V = volAt(p + nl * .04); bVis = visOf(V, nl); bA = V.a; bUp = V.g - .498;
    vec3 tint = lin(vC.rgb); if ((fl & 2) == 2) { float bl = p.y - .115 + (mac - .5) * .012, bw = max(fwidth(p.y), .003); tint = mix(vec3(.225, .040, .022), tint, smoothstep(-bw, bw, bl)); tint = mix(tint, vec3(.035, .045, .055), smoothstep(-bw, bw, bl) * smoothstep(.05 + bw, .05 - bw, bl)); } vec3 c = tint; float lum; bRough = .8; bMetal = 0.; bRef = 1.; bGlow = 0.; bEmi = vec3(0.); vec2 nxy = B.rg * 2. - 1.; float nk = 1., chipM = 0.; vec2 flis = vec2(0.), eu = max(fwidth(uvT), vec2(1.2 / 1024., 1.2 / 512.));
    float e = edge * smoothstep(.16, .62, edge * .55 + md.g * .75 + (tone - .5) * .5 - .12);
    vec4 WA = A, WB = B; if (K == 1 || K == 12) { WA = texture(uA, vec3(uvT, 0.)); WB = texture(uB, vec3(uvT, 0.)); }
    float wt = WA.r * WA.r; vec3 wbase = K == 0 ? tint : vec3(.36, .245, .145);
    // Treverk: varme og grå partier, mørke sprekker, lyse slitte kanter
    vec3 w = wbase * mix(.50, 1.50, wt); w = mix(w, w * vec3(1.13, .95, .74), clamp((WA.b - .47) * 3.2, 0., 1.)); { float g = dot(w, vec3(.32, .55, .13)); w = mix(w, vec3(g * 1.10, g * 1.06, g * .97), clamp((mac2 - .40) * 2.4, 0., .62)); } w *= mix(.34, 1.06, smoothstep(.12, .52, WB.b));
    if (K == 0 || K == 8) { c = w; if (K == 8) c = tint * mix(.30, 1.35, tone); c = mix(c, tint * mix(1.25, 1.9, tone) + .035, e * .72); c = mix(c, c * 1.22 + .012, wear * .55); bRough = mix(.86, .60, wear) - (tone - .5) * .15; bRough -= (vC.a - .5) * 1.1; }
    else if (K == 1 || K == 12) {
      float thr = .235 + wear * .30 + edge * .17 + (1. - bVis) * .02 + (mac - .5) * .16; float aw = max(.012, fwidth(A.g) * .8), m = smoothstep(thr - aw, thr + aw, A.g);
      c = tint * mix(.62, 1.34, tone); c = mix(c, c * vec3(1.05, .98, .86), clamp((A.b - .5) * 2.5, 0., .8)); c *= mix(.62, 1.04, smoothstep(.10, .50, cav));
      #ifdef MERKE
        vec4 tx = texture(uTxt, vT); diffuseColor.a = m * smoothstep(.05, .75, tx.a); if (diffuseColor.a < .02) discard; c = lin(tx.rgb / max(tx.a, .004) * step(.004, tx.a)) * mix(.70, 1.22, tone); m = 1.;
      #else
        if ((fl & 2) == 2) c *= mix(1., .30, smoothstep(.55, 1., edge)); // beksvarte nater
      #endif
      float ring = smoothstep(thr + .055, thr + .012, A.g) * m; c = mix(c, c * 1.22 + .02, ring * .4); // tynn, lys kant der malingen løfter seg
      w = mix(w, w * vec3(.80, .76, .74), .45); c = mix(w, c, m); bRough = mix(.88, .50 + (.5 - tone) * .25 - (vC.a - .5), m); nxy = mix(WB.rg * 2. - 1., nxy * .8, m); chipM = m; flis = (vec2(smoothstep(thr - aw, thr + aw, texture(uA, vec3(uvT + vec2(eu.x, 0.), LAY[K])).g), smoothstep(thr - aw, thr + aw, texture(uA, vec3(uvT + vec2(0., eu.y), LAY[K])).g)) - m) * .0011 / (eu * PM[K]); cav = mix(WB.b, cav, m);
    } else if (K == 2 || K == 3) {
      float thr = .20 + wear * .34 + edge * .10 + (1. - bVis) * .07 + (mac - .5) * .10; float m = smoothstep(thr - .02, thr + .02, A.g), st = smoothstep(thr + .16, thr, A.g);
      vec3 rust = mix(vec3(.105, .036, .014), vec3(.40, .155, .045), smoothstep(.25, .75, tone)); c = tint * mix(.55, 1.35, tone); if (K == 3) c *= mix(.7, 1.03, smoothstep(.1, .5, cav));
      c = mix(c, tint * 1.5 + .06, e * .6 * m); c = mix(c, c * vec3(.80, .56, .38) + rust * .10, st * .62); c = mix(rust, c, m); bMetal = K == 2 ? .82 * m * (1. - st * .6) : 0.; bRough = mix(.95, (K == 2 ? .34 : .42) + (.5 - tone) * .35 + st * .2 - (vC.a - .5), m); chipM = m; flis = (vec2(smoothstep(thr - .02, thr + .02, texture(uA, vec3(uvT + vec2(eu.x, 0.), LAY[K])).g), smoothstep(thr - .02, thr + .02, texture(uA, vec3(uvT + vec2(0., eu.y), LAY[K])).g)) - m) * .0008 / (eu * PM[K]); nk = K == 3 ? .55 : .85;
    } else if (K == 4) { c = tint * mix(.70, 1.35, tone); c = mix(c, vec3(.16, .155, .14) , smoothstep(.55, .8, A.g) * .35 + e * .25); bRough = .62 + (tone - .5) * .3 - (vC.a - .5); nk = .7; }
    else if (K == 5) { c = tint * mix(.74, 1.24, tone); c = mix(c, c * 1.35 + .03, e * .5); c = mix(c, c * vec3(.62, .55, .46), smoothstep(.56, .75, A.g) * .55); bRough = .34 + (.5 - tone) * .3 - (vC.a - .5); nk = .6; }
    else if (K == 6) { c = tint * mix(.22, 1.55, tone); c = mix(c, c * vec3(.62, .58, .50), clamp((mac2 - .45) * 2., 0., .6)); bRough = .92; nk = 1.; }
    else if (K == 7) { c = tint * mix(.48, 1.42, tone); bRough = .95; }
    else if (K == 9) { c = tint * mix(.72, 1.18, tone); bRough = .16 + (1. - cav) * .3; bGlow = .5; nk = .5; }
    else if (K == 10) { c = vec3(0.); bEmi = tint * (vC.a * 4.); }
    else { c = tint * mix(.68, 1.28, tone); bRough = .92 - (vC.a - .5); nk = .6; }
    // Skitt samler seg der lyset ikke når
    if (K != 10 && K != 9) { float gr = smoothstep(.56, .16, bVis + (mac - .5) * .45 + (md.r - .7) * .35) * (ute ? .5 : 1.); c = mix(c, c * vec3(.46, .39, .33) + vec3(.004, .003, .002), gr * .78); bRough = mix(bRough, .93, gr * .6); }
    // Vannlinja utenpå: salt, grønske og blankt, vått treverk
    float wet = 0.;
    if (ute) { vec4 dr = texture(uA, vec3(p.z * 1.7 + p.x * 1.1, p.y * .16, 4.)); float wl = p.y + (mac - .5) * .10 + (dr.r * dr.r - .5) * .11;
      c = mix(c, c * vec3(.74, .70, .60), smoothstep(.52, .82, dr.g + (.45 - p.y) * .14) * .55); // render av skitt fra ripa
      float salt = smoothstep(.02, .07, wl) * smoothstep(.17, .08, wl); c = mix(c, vec3(.50, .48, .40) * (.6 + tone), salt * .42 * smoothstep(.35, .6, md.g));
      float alg = smoothstep(.055, -.03, wl); c = mix(c, mix(vec3(.030, .058, .018), vec3(.105, .130, .036), smoothstep(.3, .7, md.r * md.r + (tone - .5) * .5)), alg * .86); bRough = mix(bRough, .75, alg); chipM = mix(chipM, .5, 0.); wet = smoothstep(.17, .07, wl); }
    // Vann om bord: alt under streken er vått, og det blir liggende dammer
    { float lv = uWet - p.y + (md.r - .7) * .05; float inn = step(uIn.x, p.x) * step(p.x, uIn.y); if (!ute) wet = max(wet, smoothstep(-.02, .03, lv)); float flat_ = smoothstep(.75, .95, nl.y), dam = smoothstep(.50, .62, mac * .6 + mc.g * .5 + uDew * .25 - .1) * flat_ * uDew; wet = max(wet, max(dam, uDew * .55 * (.4 + .6 * bA) * smoothstep(-.4, .3, nl.y))); }
    if (K != 10) { bool sug = K == 0 || K == 8 || K == 6 || K == 7 || (K == 1 && chipM < .5); c *= mix(1., sug ? .50 : .74, wet); bRough = mix(bRough, sug ? .24 : .13, wet); bMetal *= 1. - wet * .2; nk *= 1. - wet * .45; }
    diffuseColor.rgb = clamp(c, 0., .92); bTr = tint;
    bN = nxy * nk - clamp(flis, -.75, .75); }`;
// Normaler uten lagrede tangenter. Per meter, så rillene ikke skaleres av UV-en.
const FNORM = /* glsl */`
  { vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition); int K = int(vM.x + .5); vec2 pm = K <= 1 || K == 12 ? vec2(2., .8) : K == 6 ? vec2(.26, .06) : K == 7 || K == 8 ? vec2(.5, .25) : vec2(1., .5); vec2 s0 = dFdx(vT) * pm, s1 = dFdy(vT) * pm; vec3 N = normal;
    vec3 a = cross(q1, N), b = cross(N, q0); vec3 tt = a * s0.x + b * s1.x, bb = a * s0.y + b * s1.y; float dt = max(dot(tt, tt), dot(bb, bb)), sc = dt < 1e-20 ? 0. : inversesqrt(dt);
    #ifndef MERKE
      normal = normalize(N + (tt * bN.x + bb * bN.y) * sc * 1.15);
    #endif
  }`;
// Himmellys og speiling: hav og himmel sees bare der båten ikke er i veien, og treverket kaster varmt lys tilbake i skyggene.
const FLIGHT = /* glsl */`
  #if NUM_HEMI_LIGHTS > 0
  { vec3 sk = hemisphereLights[0].skyColor, gn = hemisphereLights[0].groundColor, up = hemisphereLights[0].direction; float ny = dot(geometryNormal, up); float vs = bVis; sk = mix(vec3(dot(sk, vec3(.3, .5, .2))), sk, .55); gn = mix(vec3(dot(gn, vec3(.3, .5, .2))) * vec3(1.05, 1., .9), gn, .5); // fargene skal leve i skyggen også
    if ((int(vM.w + .5) & 1) == 0) gn = mix(gn, (sk * .7 + gn * .3) * uBounce * 1.7, .8); // om bord er det dørken man ser nedover, ikke sjøen
    float w = clamp(.5 + .5 * ny + 1.9 * bUp, 0., 1.); irradiance = mix(gn, sk, w) * mix(vs, 1., .06) + (sk * .55 + gn * .45) * uBounce * (1. - vs) * (.22 + 1.05 * bA); irradiance *= 1.06;
    vec3 R = reflect(-geometryViewDir, geometryNormal); float ru = dot(R, up), rr = material.roughness; vec3 RL = normalize(mat3(uInv) * (R * mat3(viewMatrix))); float so = visOf(volAt(vL + RL * .07), RL);
    vec3 env = mix(gn * .55, sk, smoothstep(-.06 - rr * .55, .10 + rr * .55, ru)); env += (sk * .75 + .25 * dot(sk, vec3(.33))) * exp(-abs(ru) * mix(9., 2.5, rr)) * .85; // lys horisont
    radiance = env * RECIPROCAL_PI * mix(.18, 1., so * so) * 1.35;
    float fr = pow(1. - saturate(dot(geometryNormal, geometryViewDir)), 3.); irradiance *= 1. + fr * .35 * vs;
    #if NUM_DIR_LIGHTS > 0
    if ((int(vM.w + .5) & 1) == 1) { // sollys som danser opp fra vannet på utsiden
      vec2 q = vec2(vL.z + vL.x * .6, vL.y * 1.3); float a = texture(uA, vec3(q * vec2(.9, .8) + vec2(uT * .035, uT * .05), 4.)).g, b = texture(uA, vec3(q * vec2(1.1, .9) + vec2(-uT * .045, uT * .037) + .37, 4.)).g; float ca = smoothstep(.10, .0, abs(a - b)); ca *= ca; irradiance += directionalLights[0].color * ca * .26 * smoothstep(.55, .02, vL.y) * (.65 - .5 * ny) * smoothstep(-.02, .06, vL.y) * smoothstep(-.25, .6, dot(geometryNormal, directionalLights[0].direction)); }
    #endif
  }
  #endif`;
const FAFTER = /* glsl */`
  { float dk = mix(1., bVis, .28); reflectedLight.directDiffuse *= dk; reflectedLight.directSpecular *= mix(1., smoothstep(.05, .5, bVis), .7);
    if (bGlow > 0.) reflectedLight.indirectDiffuse *= 1. + bGlow * .55; }`;

/** Ett materiale per båt. Samme program for alle, så ny båt gir ingen hakking. */
export function boatMat(u: BoatU, o: { merke?: boolean; smooth?: number } = {}): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', shadowSide: THREE.DoubleSide }), s = sheets();
  if (o.merke) { m.defines = { ...m.defines, MERKE: '' }; m.transparent = true; m.depthWrite = false; m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -2; m.side = THREE.DoubleSide; }
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u, { uA: { value: s.a.texture }, uB: { value: s.n.texture } });
    sh.vertexShader = VPARS + '\n' + sh.vertexShader.replace('#include <begin_vertex>', VMAIN);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + FPARS).replace('#include <map_fragment>', FMAIN).replace('#include <shadowmap_pars_fragment>', FSKY)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(bRough, .05, 1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = bMetal;')
      .replace('#include <normal_fragment_maps>', FNORM).replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += bEmi;')
      .replace('#include <lights_fragment_maps>', FLIGHT).replace('#include <aomap_fragment>', FAFTER);
  };
  m.customProgramCacheKey = () => 'baat' + (o.merke ? 'M' : ''); return m;
}

/** Rutene: nesten usynlige rett på, speiler himmelen på skrå. Tegnes etter havet, så man ser sjøen gjennom dem. */
export const glassMat = () => once('baat:glass', () => {
  const m = new THREE.MeshStandardMaterial({ color: '#0c1c20', roughness: 0.05, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.vertexShader = 'varying vec3 vGp;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vGp = position;');
    s.fragmentShader = 'varying vec3 vGp; float gA;\n' + s.fragmentShader.replace('#include <lights_fragment_maps>', `
      #if NUM_HEMI_LIGHTS > 0
      { vec3 sk = hemisphereLights[0].skyColor, gn = hemisphereLights[0].groundColor, R = reflect(-geometryViewDir, geometryNormal); float ru = dot(R, hemisphereLights[0].direction), f = pow(1. - saturate(abs(dot(geometryNormal, geometryViewDir))), 4.);
        float st = smoothstep(.02, .0, abs(fract((vGp.x + vGp.z) * .9 + vGp.y * .7) - .32) - .06) * .5 + smoothstep(.02, .0, abs(fract((vGp.x + vGp.z) * .9 + vGp.y * .7) - .47) - .018) * .4;
        radiance = vec3(0.); irradiance = vec3(0.); totalEmissiveRadiance += (mix(gn * .4, sk, smoothstep(-.1, .2, ru)) + sk * exp(-abs(ru) * 6.) * .8) * (f * .42 + st * .05 + .018); gA = clamp(f * .55 + st * .05, 0., .7); }
      #endif`).replace('#include <opaque_fragment>', 'diffuseColor.a = clamp(diffuseColor.a * .5 + gA, 0., 1.);\n#include <opaque_fragment>').replace('float gA;', 'float gA = 0.;');
  };
  m.customProgramCacheKey = () => 'baatglass'; return m;
});
