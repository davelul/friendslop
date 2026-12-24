import * as THREE from 'three';
import { Rng } from '../../sim/math';
import { rawMat } from './bake';
import { ROGUE_GLSL, WAVE_GLSL } from './wavecpu';

/** Tegner et lite ark med malte former: 0 skumdott, 1 dråpesky, 2 dråpe, 3 røyk/ild, 4 ring, 5 gnist, 6 skumfille, 7 dis */
function atlas() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d')!, r = new Rng(77);
  const cell = (i: number, f: () => void) => { g.save(); g.beginPath(); g.rect((i % 4) * 256, (i >> 2) * 256, 256, 256); g.clip(); g.translate((i % 4) * 256 + 128, (i >> 2) * 256 + 128); f(); g.restore(); };
  const blob = (x: number, y: number, R: number, a: number, soft = 0) => { const q = g.createRadialGradient(x, y, R * soft, x, y, R); q.addColorStop(0, `rgba(255,255,255,${a})`); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(x - R, y - R, R * 2, R * 2); };
  const gauss = () => (r.next() + r.next() + r.next() - 1.5) / 1.5;
  cell(0, () => { for (let i = 0; i < 70; i++) { const a = r.range(0, 6.3), d = Math.sqrt(r.next()) * 78; blob(Math.cos(a) * d, Math.sin(a) * d, r.range(14, 40), 0.22, 0.2); } });
  cell(1, () => { // en klatt med tydelig kant, noen fingre ut fra den og få, store dråper ytterst
    for (let i = 0; i < 30; i++) blob(gauss() * 50, gauss() * 40, r.range(12, 32), 0.26, 0.4); g.fillStyle = '#fff';
    for (let i = 0; i < 34; i++) { const a = r.range(0, 6.3), b = a + r.range(-0.35, 0.35), l = r.range(40, 96), n = 5 + Math.floor(l / 9), w = r.range(2.2, 6); // hver finger er en rad dråper som blir tynnere og slipper taket
      for (let k = 0; k < n; k++) { const u = k / (n - 1), d = 16 + (l - 16) * u, c = a + (b - a) * u, R = w * (1 - 0.72 * u) * r.range(0.75, 1.2); g.globalAlpha = r.range(0.6, 0.95) * (1 - 0.35 * u); g.beginPath(); g.ellipse(Math.cos(c) * d + gauss() * 2.5, Math.sin(c) * d + gauss() * 2.5, (l / n) * (0.75 - 0.35 * u), R, c, 0, 7); g.fill(); } }
    for (let i = 0; i < 90; i++) { const x = gauss() * 116, y = gauss() * 104, R = Math.pow(r.next(), 3) * 5 + 1.3; g.globalAlpha = r.range(0.55, 1); g.beginPath(); g.ellipse(x, y, R, R * r.range(0.6, 1.4), r.range(0, 3), 0, 7); g.fill(); } g.globalAlpha = 1; });
  cell(2, () => { blob(0, 0, 100, 1, 0.62); });
  cell(3, () => { for (let i = 0; i < 46; i++) { const a = r.range(0, 6.3), d = Math.sqrt(r.next()) * 62; blob(Math.cos(a) * d, Math.sin(a) * d, r.range(26, 54), 0.42, 0.55); } });
  cell(4, () => { for (let i = 0; i < 260; i++) { const a = r.range(0, 6.3), d = 98 + gauss() * 13; blob(Math.cos(a) * d, Math.sin(a) * d, r.range(3, 13), 0.5, 0.3); } });
  cell(5, () => { blob(0, 0, 60, 1, 0.1); g.fillStyle = '#fff'; for (let i = 0; i < 4; i++) { g.rotate(Math.PI / 4); const l = i & 1 ? 120 : 62; g.beginPath(); g.moveTo(-l, 0); g.lineTo(0, 4); g.lineTo(l, 0); g.lineTo(0, -4); g.fill(); } });
  // Revet flak: tråder og dråper på langs av farten (x), tettest bak
  cell(6, () => { for (let i = 0; i < 22; i++) blob(gauss() * 70 - 14, gauss() * 34, r.range(14, 34), 0.10); g.strokeStyle = '#fff'; g.lineCap = 'round'; for (let i = 0; i < 110; i++) { let x = gauss() * 84 - 26, y = gauss() * 46, a = y * 0.006 + r.range(-0.35, 0.35); const w = r.range(0.6, 2.6); for (let k = 0; k < 6; k++) { g.globalAlpha = 0.85 - k * 0.13; g.lineWidth = w * (1 - k * 0.13); g.beginPath(); g.moveTo(x, y); a += r.range(-0.3, 0.3); x += Math.cos(a) * 8; y += Math.sin(a) * 8; g.lineTo(x, y); g.stroke(); } } g.globalAlpha = 1; for (let i = 0; i < 620; i++) blob(gauss() * 116, gauss() * 72, Math.pow(r.next(), 6) * 3.6 + 0.8, 0.95, 0.5); });
  cell(7, () => { for (let i = 0; i < 40; i++) { blob(gauss() * 70, gauss() * 46, r.range(30, 58), 0.085); } });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; return t;
}

let sheet: THREE.Texture | null = null; // deles av alle, tegnes én gang

const PV = /* glsl */`
attribute vec4 aPos,aVel,aCol,aMis; varying vec2 vT; varying vec4 vC; varying float vK; varying vec2 vQ;
uniform vec3 uLit,uKV; uniform float uFogK;
void main(){
  vec4 v=viewMatrix*vec4(aPos.xyz,1.); vec2 q=position.xy; float sz=aVel.w==2.?min(aPos.w,-v.z*.0045):aPos.w; vec2 ax=vec2(1.,0.); float st=aMis.y;
  if(st>0.){ vec3 vv=mat3(viewMatrix)*aVel.xyz; float L=length(vv.xy); ax=L>1e-3?vv.xy/L:ax; q.x*=1.+min(L*st,7.); } else { float c=cos(aMis.x),s=sin(aMis.x); ax=vec2(c,s); }
  v.xy+=(ax*q.x+vec2(-ax.y,ax.x)*q.y)*sz; float k=aVel.w, dyp=k==2.?.02:min(min(aPos.w*(.6-v.z*.35),-v.z*.3),2.5);
  gl_Position=projectionMatrix*v; vec4 fr=projectionMatrix*vec4(v.xy,v.z+dyp,1.); gl_Position.z=fr.z/max(fr.w,.01)*gl_Position.w; // bare dybden flyttes fram, så vannflata ikke kutter flakene i en rett strek
  vec2 cell=vec2(mod(k,4.),1.-floor(k/4.)); vT=(cell+position.xy*.496+.5)*vec2(.25,.5); vQ=vec2(dot(ax*position.x+vec2(-ax.y,ax.x)*position.y,uKV.xy),max(-uKV.z,0.)); vK=k; // lyset kommer fra sola eller månen, og skinner gjennom når den står bak
  float soft=(k==1.||k>5.5)?aPos.w:0.; float near=k==2.&&aMis.z<.5?smoothstep(.5,2.5,-v.z):smoothstep(.15+soft*.7,.9+soft*3.4,-v.z); vC=vec4(mix(uLit,vec3(1.),aMis.w)*aCol.rgb,aCol.a*near); vC.a*=exp(-pow(v.z*uFogK,2.)); vK=aMis.z;
}`;
const PF = /* glsl */`uniform sampler2D uT; varying vec2 vT; varying vec4 vC; varying float vK; varying vec2 vQ;
void main(){ float tk=texture2D(uT,vT).a, a=tk*vC.a; if(a<.004) discard; // to toner: skyggeside i sjøens farge, lysside mot sola, og tynne kanter som lyser i motlys
  float ly=smoothstep(.28,.74,.50+.46*vQ.x+(.5-tk)*.30+vQ.y*vQ.y*(1.-tk)*.9); vec3 c=vC.rgb*mix(vec3(1.),mix(vec3(.50,.70,.76),vec3(1.02),ly),1.-vK); gl_FragColor=vec4(c*a,a*(1.-vK)); }`;

/** Fast basseng med partikler. Ingen allokeringer etter oppstart. add=1 gir selvlysende. */
export class Particles {
  mesh: THREE.Mesh; readonly max: number; private n = 0; mat: THREE.ShaderMaterial;
  private px: Float32Array; private vel: Float32Array; private col: Float32Array; private mis: Float32Array; private sim: Float32Array; private attrs: THREE.InstancedBufferAttribute[]; private geo: THREE.InstancedBufferGeometry;
  wx = 0; wz = 0;
  constructor(max: number) {
    this.max = max; this.px = new Float32Array(max * 4); this.vel = new Float32Array(max * 4); this.col = new Float32Array(max * 4); this.mis = new Float32Array(max * 4); this.sim = new Float32Array(max * 7);
    const g = (this.geo = new THREE.InstancedBufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.attrs = [this.px, this.vel, this.col, this.mis].map((a) => { const b = new THREE.InstancedBufferAttribute(a, 4); b.setUsage(THREE.DynamicDrawUsage); return b; });
    ['aPos', 'aVel', 'aCol', 'aMis'].forEach((k, i) => g.setAttribute(k, this.attrs[i]!)); g.instanceCount = 0;
    this.mat = rawMat({ vertexShader: PV, fragmentShader: PF, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uT: { value: (sheet ??= atlas()) }, uLit: { value: new THREE.Color(1, 1, 1) }, uKV: { value: new THREE.Vector3(0, 1, 0) }, uFogK: { value: 0 } } });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; this.mesh.name = 'partikler';
  }
  /** kind: rute i arket. grow: størrelse/s. drag 1/s. grav m/s². stretch: strekk med farten. add 0..1 */
  spawn(kind: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, life: number, r: number, g: number, b: number, a: number, grow = 0, drag = 0, grav = 9.8, stretch = 0, add = 0, rot = 0, unlit = 0) {
    if (this.n >= this.max) return; const i = this.n++, j = i * 4, s = i * 7;
    this.px[j] = x; this.px[j + 1] = y; this.px[j + 2] = z; this.px[j + 3] = size; this.vel[j] = vx; this.vel[j + 1] = vy; this.vel[j + 2] = vz; this.vel[j + 3] = kind;
    this.col[j] = r; this.col[j + 1] = g; this.col[j + 2] = b; this.col[j + 3] = 0; this.mis[j] = rot; this.mis[j + 1] = stretch; this.mis[j + 2] = add; this.mis[j + 3] = Math.max(unlit, add);
    this.sim[s] = life; this.sim[s + 1] = life; this.sim[s + 2] = grow; this.sim[s + 3] = drag; this.sim[s + 4] = grav; this.sim[s + 5] = a; this.sim[s + 6] = (rot * 7.3) % 2 - 1;
  }
  update(dt: number) {
    const { px, vel, col, mis, sim } = this;
    for (let i = 0; i < this.n; i++) {
      const s = i * 7; sim[s]! -= dt;
      if (sim[s]! <= 0) { const l = --this.n; if (l !== i) { px.copyWithin(i * 4, l * 4, l * 4 + 4); vel.copyWithin(i * 4, l * 4, l * 4 + 4); col.copyWithin(i * 4, l * 4, l * 4 + 4); mis.copyWithin(i * 4, l * 4, l * 4 + 4); sim.copyWithin(s, l * 7, l * 7 + 7); } i--; continue; }
      const j = i * 4, d = Math.exp(-sim[s + 3]! * dt), wk = 1 - d;
      vel[j] = vel[j]! * d + this.wx * wk; vel[j + 2] = vel[j + 2]! * d + this.wz * wk; vel[j + 1] = vel[j + 1]! * d - sim[s + 4]! * dt;
      px[j]! += vel[j]! * dt; px[j + 1]! += vel[j + 1]! * dt; px[j + 2]! += vel[j + 2]! * dt; px[j + 3]! += sim[s + 2]! * dt; mis[j]! += sim[s + 6]! * dt * 0.6;
      const u = 1 - sim[s]! / sim[s + 1]!; col[j + 3] = sim[s + 5]! * Math.min(1, u * 12) * Math.min(1, (1 - u) * 1.9);
    }
    this.geo.instanceCount = this.n; this.mesh.visible = this.n > 0;
    for (const a of this.attrs) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * 4); a.needsUpdate = true; }
  }
  get count() { return this.n; }
  dispose() { this.geo.dispose(); this.mat.dispose(); }
}

/** Regn, og små plask der dråpene treffer havet. Alt regnes ut i shaderen. */
export class Rain {
  group = new THREE.Group(); private rg: THREE.InstancedBufferGeometry; private sg: THREE.InstancedBufferGeometry; u: Record<string, THREE.IUniform>; private maxR: number; private maxS: number; private rm: THREE.Mesh; private sm: THREE.Mesh;
  constructor(maxR: number, maxS: number, waveU: Record<string, THREE.IUniform>) {
    this.maxR = maxR; this.maxS = maxS; const rng = new Rng(5), quad = new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3);
    const mk = (n: number) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', quad); g.setIndex([0, 1, 2, 0, 2, 3]); const a = new Float32Array(n * 4); for (let i = 0; i < a.length; i++) a[i] = rng.next(); g.setAttribute('h', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = 0; return g; };
    this.rg = mk(maxR); this.sg = mk(maxS);
    this.u = { uT: { value: 0 }, uW2: { value: new THREE.Vector3() }, uC: { value: new THREE.Color() }, uA: { value: 0 }, uOffs: { value: new THREE.Vector3() }, uW: waveU.uW!, uWp: waveU.uWp!, uRg: waveU.uRg!, uRh: waveU.uRh! };
    const rm = rawMat({
      uniforms: this.u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */`attribute vec4 h; uniform vec3 uW2,uOffs; varying float vA; varying vec2 vP; void main(){ vec3 B=vec3(26.,20.,26.); vec3 p=mod(h.xyz*B+uOffs*(.85+.3*h.w)-cameraPosition,B)-B*.5+cameraPosition; vec3 v=normalize(uW2); vec3 toC=normalize(cameraPosition-p); vec3 s=normalize(cross(v,toC)); float d=distance(p,cameraPosition);
        p+=v*position.y*(.20+.22*h.w)+s*position.x*(.0022+d*.0008); vP=position.xy; vA=smoothstep(1.4,4.5,d)*smoothstep(13.,8.,d)*(.45+.55*h.w); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: /* glsl */`uniform vec3 uC; uniform float uA; varying float vA; varying vec2 vP; void main(){ gl_FragColor=vec4(uC*uA*vA*(1.-abs(vP.x))*(1.-vP.y*vP.y),1.); }`,
    });
    const sm = rawMat({
      uniforms: this.u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */`attribute vec4 h; uniform float uT; varying vec2 vP; varying float vL,vA; ${WAVE_GLSL}${ROGUE_GLSL} void main(){ float ph=uT*2.6+h.w*7.; float cyc=floor(ph); vL=fract(ph); vec2 q=fract(h.xy+vec2(cyc*.618,cyc*.383)+h.zw*.37); 
        vec2 r=(q-.5)*24.; r+=cameraPosition.xz; vec3 p=vec3(r.x,0.,r.y)+waveD(r); if(uRh>0.) p.y+=rogueH(rogueS(r,0.));
        vec3 s=normalize(cross(vec3(0.,1.,0.),cameraPosition-p)); float d=distance(p,cameraPosition); float sz=(.022+.028*h.z); p+=s*position.x*sz*(.6+vL)+vec3(0.,1.,0.)*(position.y*.5+.42)*sz*1.7*sin(vL*2.6+.3); vP=position.xy; vA=smoothstep(12.,6.,d)*smoothstep(.7,1.6,d); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: /* glsl */`uniform vec3 uC; uniform float uA; varying vec2 vP; varying float vL,vA; void main(){ float y=vP.y*.5+.5; float crown=smoothstep(.75,.0,length(vec2(vP.x,(vP.y+.55)*1.9))); float drop=smoothstep(.20,.05,length(vec2(vP.x,(vP.y-.45)*.8))); gl_FragColor=vec4(uC*uA*vA*(crown*.28+drop)*(1.-vL)*1.5,1.); }`,
    });
    this.rm = new THREE.Mesh(this.rg, rm); this.sm = new THREE.Mesh(this.sg, sm); for (const m of [this.rm, this.sm]) { m.frustumCulled = false; m.renderOrder = 8; this.group.add(m); }
  }
  dispose() { this.rg.dispose(); this.sg.dispose(); (this.rm.material as THREE.Material).dispose(); (this.sm.material as THREE.Material).dispose(); }
  update(dt: number, t: number, amount: number, wx: number, wz: number, col: THREE.Color, k: number) {
    this.group.visible = amount > 0.02; this.rg.instanceCount = Math.floor(this.maxR * amount); this.sg.instanceCount = Math.floor(this.maxS * amount); const w = this.u.uW2!.value as THREE.Vector3; w.set(wx, -15, wz);
    const o = this.u.uOffs!.value as THREE.Vector3; o.addScaledVector(w, dt); this.u.uT!.value = t % 1000; (this.u.uC!.value as THREE.Color).copy(col); this.u.uA!.value = k;
  }
}

/** Lyn og strømbuer: bånd som alltid vender mot kameraet. */
export class Bolts {
  mesh: THREE.Mesh; private a: Float32Array; private b: Float32Array; private w: Float32Array; private geo: THREE.InstancedBufferGeometry; private n = 0; private at: THREE.InstancedBufferAttribute[]; readonly max = 700; mat: THREE.ShaderMaterial;
  constructor() {
    this.a = new Float32Array(this.max * 3); this.b = new Float32Array(this.max * 3); this.w = new Float32Array(this.max * 3);
    const g = (this.geo = new THREE.InstancedBufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.at = [this.a, this.b, this.w].map((x) => { const q = new THREE.InstancedBufferAttribute(x, 3); q.setUsage(THREE.DynamicDrawUsage); return q; }); g.setAttribute('aA', this.at[0]!); g.setAttribute('aB', this.at[1]!); g.setAttribute('aW', this.at[2]!);
    this.mat = rawMat({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: /* glsl */`attribute vec3 aA,aB,aW; varying float vS,vI,vH; void main(){ vec3 d=aB-aA; float L=length(d); vec3 dn=d/max(L,1e-4); vec3 s=normalize(cross(dn,cameraPosition-aA)); vec3 p=mix(aA-dn*aW.x*.2,aB+dn*aW.x*.2,position.x)+s*position.y*aW.x; vS=position.y; vI=aW.y; vH=aW.z; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); gl_Position.z=min(gl_Position.z,gl_Position.w*.99999); }`,
      fragmentShader: /* glsl */`varying float vS,vI,vH; void main(){ float s=min(abs(vS),1.); float core=smoothstep(.22,.08,s), gl=pow(1.-s,3.); gl_FragColor=vec4((vec3(1.)*core*9.+mix(vec3(.42,.55,1.),vec3(.35,.95,1.),vH)*gl*1.5)*vI,1.); }`,
    });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 7; this.mesh.visible = false;
  }
  begin() { this.n = 0; }
  seg(ax: number, ay: number, az: number, bx: number, by: number, bz: number, w: number, i: number, hue: number) { if (this.n >= this.max) return; const j = this.n++ * 3; this.a[j] = ax; this.a[j + 1] = ay; this.a[j + 2] = az; this.b[j] = bx; this.b[j + 1] = by; this.b[j + 2] = bz; this.w[j] = w; this.w[j + 1] = i; this.w[j + 2] = hue; }
  /** Hakkete linje. jag er største utslag i meter */
  arc(r: Rng, ax: number, ay: number, az: number, bx: number, by: number, bz: number, n: number, jag: number, w: number, i: number, hue: number, sag = 0) {
    let x = ax, y = ay, z = az; for (let k = 1; k <= n; k++) { const u = k / n, e = k === n ? 0 : Math.sin(u * Math.PI) * 0.6 + 0.4; const nx = ax + (bx - ax) * u + r.range(-jag, jag) * e, ny = ay + (by - ay) * u + r.range(-jag, jag) * e * 0.7 + sag * Math.sin(u * Math.PI), nz = az + (bz - az) * u + r.range(-jag, jag) * e; this.seg(x, y, z, nx, ny, nz, w, i, hue); x = nx; y = ny; z = nz; }
  }
  end() { this.geo.instanceCount = this.n; this.mesh.visible = this.n > 0; if (this.n) for (const a of this.at) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * 3); a.needsUpdate = true; } }
}
