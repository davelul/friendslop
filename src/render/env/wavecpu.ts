import { LEAN, makeWaves, ROGUE_L, ROGUE_W, rogueY, swell, WAVE_COUNT, type Rogue, type Wave } from '../../sim/waves';

/** Bølgene fra sim/waves.ts i shaderne, samme formel. uW = (retning x og z, k, høyde), uWp = (fase, krapphet). */
export const WAVE_GLSL = /* glsl */`
#define NWAVE ${WAVE_COUNT}
#define LEAN ${LEAN.toFixed(4)}
uniform vec4 uW[NWAVE]; uniform vec2 uWp[NWAVE];
vec3 waveD(vec2 r){ vec3 d=vec3(0.); for(int i=0;i<NWAVE;i++){ vec4 w=uW[i]; float f=w.z*dot(w.xy,r)+uWp[i].x, c=cos(f), h=(sin(f)-LEAN*c)*uWp[i].y*w.w; d.xz-=w.xy*h; d.y+=w.w*c; } return d; }
`;
/**
 * Brottsjøen i shaderne, samme formel som rogueY i sim/waves.ts. uRg = (dx, dz, d, c), uRh = høyde (0 = ingen).
 * rogueS gir (s, v, styrke på tvers). Langt unna gjøres ryggen litt bredere, ellers hakker den i det grove nettet der ute.
 */
export const ROGUE_GLSL = /* glsl */`
uniform vec4 uRg; uniform float uRh;
vec3 rogueS(vec2 r,float dist){ float L=min(${ROGUE_L.toFixed(3)},.6+3.1*max(uRh,.6))*(1.+2.*smoothstep(150.,700.,dist)); float v=(dot(vec2(-uRg.y,uRg.x),r)-uRg.w)/${ROGUE_W.toFixed(3)}; return vec3((dot(uRg.xy,r)-uRg.z)/L,L,exp(-v*v)); }
float rogueH(vec3 q){ return q.x>5.||q.x<-3.5?0.:uRh*q.z*(exp(-q.x*q.x)-.35*exp(-(q.x-1.9)*(q.x-1.9))); }
float rogueD(vec3 q){ return q.x>5.||q.x<-3.5?0.:uRh*q.z/q.y*(-2.*q.x*exp(-q.x*q.x)+.7*(q.x-1.9)*exp(-(q.x-1.9)*(q.x-1.9))); } // stigning i fartsretningen
`;

/** Samme formel som sim/waves.ts, men uten å lage søppel hver bilderute. */
export class WaveSampler {
  waves: Wave[]; t = 0; sea = 0; rogue: Rogue | null = null;
  dx = 0; dy = 0; dz = 0; /** hvor sammenpresset vannet er: 0 flatt, over 0 på kammer, 1 bryter */ fold = 0;
  mainX = 1; mainZ = 0;
  constructor(seed: number) { this.waves = makeWaves(seed); this.setSeed(seed); }
  setSeed(seed: number) { this.waves = makeWaves(seed); this.mainX = this.waves[0]!.dirx; this.mainZ = this.waves[0]!.dirz; }
  displace(x: number, z: number) {
    let dx = 0, dy = 0, dz = 0, fold = 0; const g = swell(this.sea);
    for (let i = 0; i < WAVE_COUNT; i++) {
      const v = this.waves[i]!, f = v.k * (v.dirx * x + v.dirz * z) - v.omega * this.t + v.phase, a = v.amp * g, c = Math.cos(f), s = Math.sin(f), h = v.q * a * (s - LEAN * c);
      dx -= v.dirx * h; dz -= v.dirz * h; dy += a * c; fold += v.q * a * v.k * (c + LEAN * s);
    }
    if (this.rogue) dy += rogueY(this.rogue, x, z);
    this.dx = dx; this.dy = dy; this.dz = dz; this.fold = fold;
  }
  /** Finner hvilepunktet under (x,z). Etterpå er dx/dy/dz satt. rest = x-dx, z-dz */
  height(x: number, z: number) {
    let px = x, pz = z;
    for (let i = this.sea > 0.9 ? -1 : 0; i < 3; i++) { this.displace(px, pz); px = x - this.dx; pz = z - this.dz; }
    this.displace(px, pz); return this.dy;
  }
}
