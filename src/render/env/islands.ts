import * as THREE from 'three';
import { Rng } from '../../sim/math';
import { rawMat } from './bake';
import { SKY_GLSL, type SkyUniforms } from './sky';

// Silhuetter i horisonten. De flytter seg litt med båten (parallakse), men man kommer aldri frem. Det er like greit.

const VERT = /* glsl */`attribute vec3 color; attribute float glow; uniform vec3 uOff; varying vec3 vC,vW; varying float vG;
void main(){ vec3 p=position+uOff; vC=color; vG=glow; vW=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); gl_Position.z=min(gl_Position.z,gl_Position.w*.99999); }`;
const FRAG = SKY_GLSL + /* glsl */`
varying vec3 vC,vW; varying float vG; uniform vec3 uAmb; uniform float uSunI,uHaze,uUnder; uniform vec3 uUnderCol;
void main(){ vec3 v=vW-cameraPosition; float dist=length(v); vec3 d=v/dist; vec3 n=normalize(cross(dFdx(vW),dFdy(vW)));
  float nl=max(dot(n,uKeyDir),0.); vec3 c=vC*(uAmb*(.75+.35*n.y)+uSunCol*uSunI*.30*nl);
  float gr=texture2D(uFoamTex,vec2(atan(v.z,v.x)*9.,vW.y*.006)).b; c*=.82+.4*gr;
  vec3 hz=skyBase(normalize(vec3(d.x,max(d.y,.012)+.01,d.z)));
  float f=1.-exp(-dist*uHaze*(.75+1.3*exp(-max(vW.y,0.)*.016))); f=clamp(f,.18,.95); c=mix(c,hz*mix(.97,.84,uNight),f);
  c+=vec3(1.,.72,.34)*vG*uNight*2.4; if(uMist.x>.001){ vec4 ms=mist(cameraPosition,normalize(vec3(d.x,max(d.y,0.),d.z)),dist); c=mix(ms.rgb,c,ms.a); } if(uUnder>.5) c=uUnderCol*.6; gl_FragColor=vec4(c,1.); }`;

class Builder {
  p: number[] = []; c: number[] = []; g: number[] = [];
  tri(a: number[], b: number[], d: number[], col: THREE.Color, gl = 0) { for (const v of [a, b, d]) { this.p.push(v[0]!, v[1]!, v[2]!); this.c.push(col.r, col.g, col.b); this.g.push(gl); } }
  add(geo: THREE.BufferGeometry, m: THREE.Matrix4, hex: string, gl = 0) { const col = new THREE.Color(hex); const G = geo.index ? geo.toNonIndexed() : geo, a = G.getAttribute('position'), v = new THREE.Vector3(); for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i).applyMatrix4(m); this.p.push(v.x, v.y, v.z); this.c.push(col.r, col.g, col.b); this.g.push(gl); } geo.dispose(); }
}
const hash = (x: number, y: number, s: number) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 974634777); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const vn = (x: number, y: number, s: number) => { const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy); return (hash(i, j, s) * (1 - u) + hash(i + 1, j, s) * u) * (1 - v) + (hash(i, j + 1, s) * (1 - u) + hash(i + 1, j + 1, s) * u) * v; };
const ridge = (x: number, y: number, s: number) => { let a = 0.6, r = 0; for (let o = 0; o < 4; o++) { r += a * (1 - Math.abs(vn(x, y, s + o) * 2 - 1)); x = x * 2.1 + 3; y = y * 2.1 + 7; a *= 0.45; } return r; };

type Kind = 'fjell' | 'platå' | 'nåler' | 'holme' | 'fyr' | 'rigg' | 'isfjell' | 'and' | 'torsk' | 'nisse' | 'ferge' | 'kopp';
const T = new THREE.Matrix4(), T2 = new THREE.Matrix4(), E = new THREE.Euler(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3();

export class Islands {
  mesh: THREE.Mesh; beam: THREE.Mesh; mat: THREE.ShaderMaterial; beamMat: THREE.ShaderMaterial; private key = ''; private light = new THREE.Vector3(); private hasLight = false; off = new THREE.Vector3();
  constructor(su: SkyUniforms) {
    this.mat = rawMat({ vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, uniforms: { ...su, uOff: { value: this.off }, uAmb: { value: new THREE.Color() }, uSunI: { value: 1 }, uHaze: { value: 0.0007 }, uUnder: { value: 0 }, uUnderCol: { value: new THREE.Color() } } });
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 0.4; this.mesh.name = 'øyer';
    // Fyrlykt: glød og to roterende lyskjegler
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0, -1, -1, 1, 1, -1, 1, 1, 1, 1, -1, 1, 1, -1, -1, 2, 1, -1, 2, 1, 1, 2, -1, 1, 2]), 3)); g.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7, 8, 9, 10, 8, 10, 11]);
    this.beamMat = rawMat({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uP: { value: this.light }, uA: { value: 0 }, uI: { value: 0 }, uMist: su.uMist },
      vertexShader: /* glsl */`uniform vec3 uP; uniform float uA; uniform vec4 uMist; varying vec3 vP; varying float vF; void main(){ vP=position; vec3 toC=normalize(cameraPosition-uP); vec3 p; vF=1.;
        if(position.z<.5){ vec3 r=normalize(cross(vec3(0.,1.,0.),toC)); p=uP+(r*position.x+vec3(0.,1.,0.)*position.y)*70.*(1.+1.6*uMist.x); float a=max(cos(uA+atan(toC.z,toC.x)),0.); vF=.22+pow(a,14.)*2.6+pow(max(-cos(uA+atan(toC.z,toC.x)),0.),14.)*2.6; }
        else { float an=uA+(position.z-1.)*3.14159265; vec3 dir=vec3(cos(an),.0,-sin(an)); float t=position.x*.5+.5; vec3 w=normalize(cross(dir,toC)); p=uP+dir*t*620.+w*position.y*mix(2.5,58.,t); vF=.30; }
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); gl_Position.z=min(gl_Position.z,gl_Position.w*.99999); }`,
      fragmentShader: /* glsl */`varying vec3 vP; varying float vF; uniform float uI; uniform vec4 uMist; void main(){ float a; if(vP.z<.5){ float r=length(vP.xy); a=smoothstep(1.,0.,r); a=a*a*a*.5+smoothstep(.10,.03,r)*3.*(1.-uMist.x); a*=1.-.55*uMist.x; } else { float t=vP.x*.5+.5; a=(1.-t)*(1.-t)*smoothstep(1.,0.,abs(vP.y))*(1.-uMist.x); } gl_FragColor=vec4(vec3(1.,.86,.58)*a*vF*uI,1.); }`,
    });
    this.beam = new THREE.Mesh(g, this.beamMat); this.beam.frustumCulled = false; this.beam.renderOrder = 2.9;
  }
  build(seed: number, region: number) {
    const key = `${seed}/${region}`; if (key === this.key) return; this.key = key; const r = new Rng(seed * 31 + region * 977 + 11), b = new Builder(); this.hasLight = false; this.placed = [];
    const sets: Kind[][] = [
      ['fjell', 'fjell', 'fjell', 'platå', 'holme', 'fyr', 'nåler', 'holme', r.pick(['and', 'ferge', 'nisse'] as const), 'fjell', 'holme'],
      ['platå', 'nåler', 'rigg', 'fyr', 'holme', r.pick(['torsk', 'kopp', 'nisse'] as const), 'rigg', 'nåler', 'fjell', r.pick(['and', 'ferge'] as const)],
      ['fjell', 'isfjell', 'fjell', 'isfjell', 'isfjell', 'fyr', 'isfjell', 'nåler', 'isfjell', r.pick(['torsk', 'and', 'ferge'] as const), 'fjell'],
    ];
    const kinds = r.shuffle([...sets[Math.min(2, Math.max(0, region | 0))]!]), n = kinds.length, a0 = r.range(0, 6.28);
    kinds.forEach((k, i) => { const a = a0 + ((i + r.range(-0.32, 0.32)) / n) * Math.PI * 2, big = k === 'fjell' || k === 'platå', d = big ? r.range(1500, 2900) : k === 'isfjell' ? r.range(480, 1300) : r.range(800, 1500); this.placed.push({ k, x: Math.cos(a) * d, z: Math.sin(a) * d }); this.make(b, k, Math.cos(a) * d, Math.sin(a) * d, r, region); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3)); g.setAttribute('glow', new THREE.Float32BufferAttribute(b.g, 1));
    this.mesh.geometry.dispose(); this.mesh.geometry = g;
  }
  private land(b: Builder, x: number, z: number, R: number, H: number, n: number, sd: number, f: (u: number, v: number, r: number) => number, cols: [string, string, string], snow: number): number {
    const [low, mid, top] = cols.map((c) => new THREE.Color(c)) as [THREE.Color, THREE.Color, THREE.Color], hs: number[] = [], c = new THREE.Color();
    const pt = (i: number, j: number) => { const u = (i / n) * 2 - 1 + (hash(i, j, sd) - 0.5) * 1.1 / n, v = (j / n) * 2 - 1 + (hash(j, i, sd + 1) - 0.5) * 1.1 / n; return [x + u * R, hs[j * (n + 1) + i]!, z + v * R]; };
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const u = (i / n) * 2 - 1, v = (j / n) * 2 - 1, rr = Math.hypot(u, v); hs.push(rr >= 1 ? -30 : f(u, v, rr) * H - 12); }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const A = pt(i, j), B = pt(i + 1, j), C = pt(i, j + 1), D = pt(i + 1, j + 1); if (Math.max(A[1]!, B[1]!, C[1]!, D[1]!) < -8) continue;
      const put = (p: number[], q: number[], s: number[]) => { const h = (p[1]! + q[1]! + s[1]!) / 3 / H, st = (Math.max(p[1]!, q[1]!, s[1]!) - Math.min(p[1]!, q[1]!, s[1]!)) / (R * 2 / n); c.copy(st > 0.9 ? mid : low).lerp(mid, Math.min(1, Math.max(0, h * 1.6))); if (h > snow + hash(i, j, sd + 5) * 0.16 && st < 1.9) c.copy(top); b.tri(p, q, s, c); };
      put(A, C, B); put(B, C, D);
    }
    let ht = 1e9; const m = n >> 1; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) ht = Math.min(ht, hs[(m + j) * (n + 1) + m + i]!); return ht;
  }
  private box(b: Builder, x: number, y: number, z: number, sx: number, sy: number, sz: number, col: string, gl = 0, ry = 0) { b.add(new THREE.BoxGeometry(1, 1, 1), T.compose(P.set(x, y, z), Q.setFromEuler(E.set(0, ry, 0)), S.set(sx, sy, sz)), col, gl); }
  private make(b: Builder, k: Kind, x: number, z: number, r: Rng, region: number) {
    const sd = r.int(1, 1e6), arctic = region === 2, rock: [string, string, string] = arctic ? ['#5c6c80', '#46546a', '#f4f8ff'] : region === 1 ? ['#4a5a44', '#565c5c', '#dfe6e2'] : ['#3d6a48', '#5b6670', '#f2f6f8'];
    const snow = arctic ? 0.22 : region === 1 ? 0.8 : 0.62, face = Math.atan2(-z, -x);
    const hill = (R: number, H: number) => this.land(b, x, z, R, H, 14, sd, (u, v, q) => (1 - q * q) * (0.45 + 0.75 * vn(u * 2.2 + 9, v * 2.2 + 9, sd)), rock, arctic ? 0.4 : 9);
    // Flat topp til å stå på. Gir høyden midt på, så tingene faktisk står på bakken.
    const stand = (R: number, H: number) => this.land(b, x, z, R, H, 18, sd, (u, v, q) => Math.min(1, Math.max(0, (1 - q) * 2.1 + (vn(u * 5 + 9, v * 5 + 9, sd) - 0.5) * 0.35)) * (0.86 + 0.14 * vn(u * 3 + 9, v * 3 + 9, sd)), rock, arctic ? 0.4 : 9);
    if (k === 'fjell') { const R = r.range(420, 820), H = r.range(300, 560), sk = r.range(0.8, 1.7); this.land(b, x, z, R, H, 40, sd, (u, v, q) => Math.pow(Math.max(0, 1 - q), 0.8) * Math.pow(ridge(u * sk + 5, v * sk + 5, sd), 1.6) * 1.25, rock, snow); }
    else if (k === 'platå') { const R = r.range(300, 560), H = r.range(170, 300), cut = r.range(0.5, 0.75), px = r.range(0.2, 0.55); this.land(b, x, z, R, H, 38, sd, (u, v, q) => { const e = 1 - q + (vn(u * 4 + 4, v * 4 + 4, sd) - 0.5) * 0.5; const s = Math.min(1, Math.max(0, e * 4.2 - 0.35)), s2 = Math.min(1, Math.max(0, (e - px) * 5)); return s * cut * (0.88 + 0.16 * vn(u * 9 + 9, v * 9 + 9, sd + 2)) + s2 * (1 - cut); }, rock, arctic ? 0.4 : 0.9); }
    else if (k === 'nåler') { const m = r.int(3, 6); for (let i = 0; i < m; i++) { const a = r.range(0, 6.3), d = i ? r.range(40, 170) : 0, h = r.range(55, 190) * (i ? 0.7 : 1.1), w = h * r.range(0.16, 0.3); this.land(b, x + Math.cos(a) * d, z + Math.sin(a) * d, w * 1.6, h, 9, sd + i, (u, v, q) => Math.pow(Math.max(0, 1 - q), 0.42) * (0.75 + 0.5 * vn(u * 3 + 7, v * 3 + 7, sd + i)), rock, arctic ? 0.6 : 9); } }
    else if (k === 'holme') { const R = r.range(90, 210); hill(R, R * 0.28); const m = arctic ? 0 : r.int(10, 26); for (let i = 0; i < m; i++) { const a = r.range(0, 6.3), d = Math.sqrt(r.next()) * R * 0.55, h = r.range(11, 26); b.add(new THREE.ConeGeometry(h * 0.27, h, 5), T.makeTranslation(x + Math.cos(a) * d, R * 0.13 + h * 0.4, z + Math.sin(a) * d), region === 1 ? '#33463a' : '#23513a'); }
      if (r.chance(0.8)) { const hx = x + Math.cos(face) * R * 0.45, hz = z + Math.sin(face) * R * 0.45, y = R * 0.13; this.box(b, hx, y + 4, hz, 14, 9, 9, '#b8362a', 0, -face); b.add(new THREE.ConeGeometry(9.5, 6, 4), T.compose(P.set(hx, y + 11, hz), Q.setFromEuler(E.set(0, 0.78 - face, 0)), S.set(1, 1, 1)), '#39353a'); this.box(b, hx + Math.cos(face) * 6, y + 4.5, hz + Math.sin(face) * 6, 5, 2.6, 6, '#ffd890', 1, -face); } }
    else if (k === 'fyr') { hill(80, 34); const y = 14, h = 52; for (let i = 0; i < 4; i++) b.add(new THREE.CylinderGeometry(6.4 - (i + 1) * 0.6, 6.4 - i * 0.6, h / 4, 9), T.makeTranslation(x, y + h / 4 * (i + 0.5), z), i & 1 ? '#c8362c' : '#f4f0e6'); b.add(new THREE.CylinderGeometry(3.6, 3.6, 7, 8), T.makeTranslation(x, y + h + 3.5, z), '#ffe6a8', 1.6); b.add(new THREE.ConeGeometry(5.2, 5.5, 8), T.makeTranslation(x, y + h + 9.6, z), '#a82a22'); this.box(b, x + 18, y + 3, z, 16, 9, 11, '#f0ece0'); if (!this.hasLight) { this.hasLight = true; this.light0.set(x, y + h + 3.5, z); } }
    else if (k === 'rigg') { const s = r.range(0.9, 1.25), o = (dx: number, y: number, dz: number, a: number, h: number, c: number, col: string, gl = 0) => this.box(b, x + dx * s, y * s, z + dz * s, a * s, h * s, c * s, col, gl); for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) o(i * 24, 14, j * 20, 7, 64, 7, '#d8b13c'); o(0, 48, 0, 74, 9, 58, '#8a8f94'); o(-14, 60, 4, 34, 16, 34, '#c9ccc8'); o(-14, 70, 4, 26, 6, 26, '#e06a2c'); o(26, 62, -14, 16, 22, 16, '#5d6a74'); for (let i = 0; i < 5; i++) o(20, 72 + i * 13, 12, 12 - i * 2, 13, 12 - i * 2, i & 1 ? '#c8402c' : '#e4e0d4'); o(-46, 74, 0, 30, 3, 3, '#d8b13c'); for (let i = 0; i < 7; i++) o(-30 + i * 10, 53, 29.4, 3, 2.4, 1, '#ffd890', 1.4); o(-60, 82, 0, 3, 12, 3, '#ffb060', 3); b.add(new THREE.CylinderGeometry(13, 13, 1.6, 10), T.makeTranslation(x - 14 * s, 76 * s, z + 14 * s), '#4a6a5a'); }
    else if (k === 'isfjell') { const R = r.range(45, 130), H = R * r.range(0.6, 1.3), t = r.range(-0.5, 0.5); this.land(b, x, z, R, H, 13, sd, (u, v, q) => { const e = 1 - q + (vn(u * 3 + 4, v * 3 + 4, sd) - 0.5) * 0.4; return Math.min(1, Math.max(0, e * 3.2 - 0.3)) * Math.max(0.12, 0.5 + t * u + 0.6 * (vn(u * 2 + 3, v * 2 + 1, sd + 3) - 0.3) + 0.35 * v * t); }, ['#a8d8ec', '#7cbcdc', '#ffffff'], 0.3); }
    else { // Tullestedene
      const base = r.range(0.95, 1.4); let y0 = 0; const at = (dx: number, y: number, dz: number, sx: number, sy: number, sz: number, rx = 0, ry = 0, rz = 0) => { T2.compose(P.set(x, y0, z), Q.setFromEuler(E.set(0, -face + Math.PI / 2 + 0.75, 0)), S.set(base, base, base)); T.compose(P.set(dx, y, dz), Q.setFromEuler(E.set(rx, ry, rz)), S.set(sx, sy, sz)); return T.premultiply(T2); };
      const sph = () => new THREE.IcosahedronGeometry(1, 2);
      if (k === 'and') { y0 = stand(135, 46) - (7 + 4) * base; b.add(sph(), at(0, 34, 0, 34, 27, 44), '#ffcf33'); b.add(sph(), at(0, 76, 24, 22, 22, 22), '#ffcf33'); b.add(new THREE.ConeGeometry(1, 1, 8), at(0, 73, 50, 11, 18, 5, Math.PI / 2), '#ff7f2a'); b.add(new THREE.ConeGeometry(1, 1, 7), at(0, 46, -44, 15, 34, 9, -0.9), '#f2bd22'); for (const s of [-1, 1]) { b.add(sph(), at(s * 32, 38, -4, 7, 15, 25), '#f2bd22'); b.add(sph(), at(s * 13, 82, 39, 4, 5, 4), '#15181c'); } }
      else if (k === 'nisse') { y0 = stand(125, 46) - (0 + 3) * base; b.add(new THREE.CylinderGeometry(1, 1.25, 1, 10), at(0, 28, 0, 24, 56, 24), '#9a9c98'); b.add(sph(), at(0, 62, 2, 20, 18, 18), '#e8b490'); b.add(new THREE.ConeGeometry(1, 1, 10), at(0, 111, -3, 22, 74, 22, -0.12), '#c42a26'); b.add(new THREE.ConeGeometry(1, 1, 9), at(0, 42, 13, 17, 46, 9, Math.PI), '#f2f0ea'); b.add(sph(), at(0, 62, 21, 6, 5.5, 6), '#d98a6a'); }
      else if (k === 'torsk') { y0 = stand(120, 44) - (2 + 3) * base; b.add(sph(), at(0, 64, 0, 17, 58, 24), '#8c8f86'); b.add(new THREE.ConeGeometry(1, 1, 4), at(0, 8, 0, 6, 34, 30), '#7a7d75'); b.add(sph(), at(0, 98, 18, 13, 14, 18), '#8c8f86'); for (const s of [-1, 1]) { b.add(sph(), at(s * 12, 106, 20, 5, 7, 7), '#f4f2ea'); b.add(sph(), at(s * 15, 106, 22, 3, 3.6, 3.6), '#15181c'); b.add(new THREE.ConeGeometry(1, 1, 4), at(s * 20, 60, 6, 3, 26, 12, 0, 0, s * 2.2), '#7a7d75'); } b.add(new THREE.ConeGeometry(1, 1, 4), at(0, 70, -28, 3, 38, 14, -0.5), '#7a7d75');  }
      else if (k === 'kopp') { y0 = stand(135, 46) - (8 + 3) * base; b.add(new THREE.CylinderGeometry(1, 0.78, 1, 16), at(0, 46, 0, 40, 76, 40), '#f2efe6'); b.add(new THREE.CylinderGeometry(1, 1, 1, 16), at(0, 83.6, 0, 36, 1.4, 36), '#4a2c1a'); b.add(new THREE.TorusGeometry(1, 0.24, 6, 14), at(50, 46, 0, 22, 24, 22), '#f2efe6'); b.add(new THREE.CylinderGeometry(1, 0.96, 1, 16), at(0, 40, 0, 39, 10, 39), '#2f6fb0'); }
      else { const R = 230, H = 150, y = 6; y0 = this.land(b, x, z, R, H, 30, sd, (u, v, q) => Math.min(0.72, Math.pow(Math.max(0, 1 - q), 0.8) * (0.95 + 0.6 * ridge(u * 1.4 + 5, v * 1.4 + 5, sd))) * (0.95 + 0.05 * vn(u * 9 + 9, v * 9 + 9, sd)), rock, snow) + 5; b.add(new THREE.BoxGeometry(1, 1, 1), at(0, y, 0, 26, 18, 118, 0.05, 0, 0.09), '#c23a30'); b.add(new THREE.BoxGeometry(1, 1, 1), at(-1, y + 16, 2, 22, 16, 92, 0.05, 0, 0.09), '#f4f2ea'); b.add(new THREE.BoxGeometry(1, 1, 1), at(-2, y + 24, 30, 20, 10, 20, 0.05, 0, 0.09), '#f4f2ea'); b.add(new THREE.BoxGeometry(1, 1, 1), at(-3, y + 32, -18, 9, 18, 12, 0.05, 0, 0.09), '#1c3f78'); for (let i = 0; i < 9; i++) b.add(new THREE.BoxGeometry(1, 1, 1), at(-1, y + 16 - (i - 4) * 0.48, 2 + (i - 4) * 9.6, 23, 4, 4.4, 0.05, 0, 0.09), '#ffdf9a', 1.2); }
    }
  }
  /** Hva som står hvor, for testsiden */
  placed: { k: string; x: number; z: number }[] = [];
  private light0 = new THREE.Vector3();
  follow(cam: THREE.Vector3, t: number, night: number) { const k = 0.82; this.off.set(cam.x * k, 0, cam.z * k); this.light.copy(this.light0).add(this.off); this.beam.visible = this.hasLight && night > 0.02; this.beamMat.uniforms.uA!.value = (t * 0.7) % (Math.PI * 2); this.beamMat.uniforms.uI!.value = night; }
}
