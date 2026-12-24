import * as THREE from 'three';
import { rawMat } from './bake';
import type { Mood } from './palette';

// Havtåka langt ute. Hav, himmel, øyer og speilhimmelen regner den ut med samme funksjon, så det aldri blir en kant i horisonten.
// Alt styres av tall. Ingenting bygges på nytt når den siger inn.

export const makeMistUniforms = () => ({
  uMist: { value: new THREE.Vector4() }, // styrke, jevn demning, banker, 0
  uMistW: { value: new THREE.Vector4() }, uMistC: { value: new THREE.Color() }, uMistG: { value: new THREE.Color() }, uMistN: { value: 5 },
});

/** rgb: tåkas eget lys, a: hvor mye som slipper gjennom. o er øyet, far er veien til det man ser på. */
export const MIST_GLSL = /* glsl */`
uniform vec4 uMist,uMistW; uniform vec3 uMistC,uMistG; uniform int uMistN;
vec4 mist(vec3 o, vec3 d, float far){
  float H=75., k=d.y/H, e=exp(-clamp(o.y,-4.,60.)/H), q=clamp(k*far,-1.5,40.), tau=uMist.y*e*(abs(q)<1e-3?far:far*(1.-exp(-q))/q), bank=0., t0=2.5;
  for(int i=0;i<uMistN;i++){ float t1=t0*1.85, w=min(far,t1)-t0; if(w<=0.) break; vec3 X=o+d*min(mix(t0,t1,.45),far);
    float n=textureLod(uFoamTex,X.xz*.0105+uMistW.xy,1.).b*.64+textureLod(uFoamTex,X.xz*.029+uMistW.zw+vec2(X.y*.013,0.),1.).b*.36, b=smoothstep(.43,.60,n);
    bank+=w*b*exp(-max(X.y+.5,0.)/(.8+5.5*b*b)); t0=t1; }
  tau+=bank*uMist.z; tau=min(tau,60.); float T=exp(-tau*tau/(tau+1.1));
  float up=smoothstep(-.05,.75,d.y), s=max(dot(d,uGlowDir),0.), th=bank*uMist.z/(tau+.35);
  float bil=textureLod(uFoamTex,d.xz/(abs(d.y)+.42)*.085+uMistW.xy*.7+.37,1.5).b*.6+textureLod(uFoamTex,d.xz/(abs(d.y)+.30)*.17-uMistW.zw*.4,1.5).b*.4; // store, trege skyer i selve tåka
  vec3 c=uMistC*(mix(.80,1.42,up)*mix(.74,1.42,th)*mix(.72,1.30,smoothstep(.36,.62,bil))); c+=uMistG*(pow(s,3.)*.35+pow(s,18.))*(.35+.65*up);
  return vec4(c+vec3(.5,.66,1.)*uFlash*.55,T);
}`;

/** Glød rundt lanternene. Lyset samles opp langs hele siktlinja gjennom tåka, så den er sterk ved lampa og dør mykt ut. */
export class Halo {
  readonly mesh: THREE.Mesh; private lamps = Array.from({ length: 4 }, () => new THREE.Vector4()); private mat: THREE.ShaderMaterial; private n = 0; private g = new THREE.InstancedBufferGeometry();
  constructor() {
    const g = this.g; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 1, 1, 1, 2, -1, 1, 3]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = 1;
    this.mat = rawMat({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uL: { value: this.lamps }, uK: { value: 0 } },
      vertexShader: /* glsl */`uniform vec4 uL[4]; varying vec3 vP; flat out vec4 vL; void main(){ vL=uL[gl_InstanceID]; vec3 r=vec3(viewMatrix[0].x,viewMatrix[1].x,viewMatrix[2].x), u=vec3(viewMatrix[0].y,viewMatrix[1].y,viewMatrix[2].y); vP=vL.xyz+(r*position.x+u*position.y)*4.5; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
      fragmentShader: /* glsl */`varying vec3 vP; flat in vec4 vL; uniform float uK; void main(){ vec3 q=vL.xyz-cameraPosition, d=normalize(vP-cameraPosition); float b=dot(q,d), r=length(vP-vL.xyz)/4.5, c=sqrt(max(dot(q,q)-b*b,0.)+.02);
        float s=(1.5708+atan(b/c))/c; float f=max(1.-r*r,0.); gl_FragColor=vec4(mix(vec3(1.,.55,.22),vec3(1.,.76,.44),smoothstep(.5,.0,r))*s*f*f*f*f*f*vL.w*uK*exp(-max(b,0.)*.035)*smoothstep(.15,.9,b),1.); }` });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5.5; this.mesh.visible = false; this.mesh.name = 'lanterneglød';
  }
  begin(k: number) { this.n = 0; this.mat.uniforms.uK!.value = k * 0.024; }
  add(p: THREE.Vector3, i: number) { if (this.n < 4 && i > 0.001) this.lamps[this.n++]!.set(p.x, p.y, p.z, i); }
  end() { this.g.instanceCount = Math.max(1, this.n); this.mesh.visible = this.n > 0 && (this.mat.uniforms.uK!.value as number) > 0; }
}

const c = new THREE.Color();
/** Demper lyset i stemningen og setter tåkas egne farger. k er 0..1. */
export function mistMood(m: Mood, k: number, u: ReturnType<typeof makeMistUniforms>, t: number, wx: number, wz: number) {
  const h = m.c.hor, l = h.r * 0.2126 + h.g * 0.7152 + h.b * 0.0722, C = u.uMistC.value, v = 0.0035; u.uMist.value.set(k, 0.030 * k ** 1.7, 0.13 * k, 0);
  C.setRGB(0.70 - 0.16 * m.night, 1 - 0.05 * m.night, 0.90 + 0.22 * m.night).multiplyScalar(l * (0.34 + 0.10 * m.night)).lerp(h, 0.04 + 0.86 * (1 - m.night * 0.5) * (1 - Math.min(1, k / 0.55)) ** 2); // lys dis i kanten av dypet, så grågrønn dag og nesten svart natt
  { const kv = Math.max(0, Math.min(1, (0.55 - m.c.sun.b) / 0.4)) * (1 - m.night); C.lerp(c.setRGB(h.r * 0.42 + 0.02, h.g * 0.55 + 0.03, h.b * 0.80 + 0.09), 0.62 * kv); }
  u.uMistG.value.copy(m.c.sun).lerp(c.setRGB(0.92, 1, 0.94), 0.72).multiplyScalar(m.night > 0.55 ? 0.05 * m.moonVis : 0.30 * m.sunVis * Math.min(1, l * 1.6));
  u.uMistW.value.set((t * wx * v) % 1, (t * wz * v) % 1, (t * wx * v * 2.3 + t * 0.0021) % 1, (t * wz * v * 2.3 - t * 0.0013) % 1).multiplyScalar(-1);
  if (k <= 0) return;
  m.sunI *= 1 - 0.88 * k; m.hemiI *= 1 - 0.30 * k; m.warm *= 1 - k; m.c.hemiS.lerp(c.copy(C).multiplyScalar(1 / Math.max(l * 0.42, 0.02)).multiplyScalar(0.55), 0.7 * k);
  m.c.deep.multiplyScalar(1 - 0.55 * k); m.c.water.lerp(c.copy(C).multiplyScalar(0.30), 0.55 * k); m.c.shal.lerp(c.copy(C).multiplyScalar(0.8), 0.45 * k).multiplyScalar(1 - 0.25 * k); m.stars *= 1 - k; m.aurora *= 1 - 0.8 * k;
}
