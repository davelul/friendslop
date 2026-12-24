// Testside for hav og himmel. dev-env.html?day=.3&storm=0&sea=.8&region=0&yaw=0&pitch=0&h=1.5&seed=7&q=hoy&t=100&sun=1
import * as THREE from 'three';
import { Environment } from '../environment';
import type { EnvState, Quality } from '../api';
import { fsMat, type FsPass } from './bake';
import { BOATS, type BoatKind } from '../../sim/boats';
import { waterHeight, waterNormal, makeWaves, type Sea } from '../../sim/waves';

const q = new URLSearchParams(location.search), num = (k: string, d: number) => (q.has(k) ? Number(q.get(k)) : d);
const canvas = document.querySelector('canvas')!; const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: q.has('igpu') ? 'low-power' : 'high-performance' });
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(num('fov', 72), innerWidth / innerHeight, 0.05, 6000); camera.rotation.order = 'YXZ';
const seed = num('seed', 7); renderer.setSize(innerWidth, innerHeight); const t0 = performance.now(); const E = new Environment(renderer, scene, camera, seed, (q.get('q') as Quality) ?? 'hoy'); E.resize(innerWidth, innerHeight); if (q.has('noscale')) E.autoScale = false;
const kind = (q.get('boat') as BoatKind) ?? 'jolle', def = BOATS[kind], W: Sea = makeWaves(seed), showBoat = num('b', 1) > 0;
const boat = new THREE.Group(); const mat = (c: string) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.7 }); const box = (x: number, y: number, z: number, a: number, b: number, c: number, col: string) => { const m = new THREE.Mesh(new THREE.BoxGeometry(a, b, c), mat(col)); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; boat.add(m); };
const H = def.gunwaleY - def.bottomY, cy = (def.gunwaleY + def.bottomY) / 2; box(-def.beam / 2 * 0.85, cy, 0, 0.08, H, def.length * 0.8, '#c0452e'); box(def.beam / 2 * 0.85, cy, 0, 0.08, H, def.length * 0.8, '#c0452e'); box(0, cy, def.length * 0.4, def.beam * 0.85, H, 0.08, '#eee6d4'); box(0, cy, -def.length * 0.4, def.beam * 0.85, H, 0.08, '#eee6d4'); box(0, def.deckY - 0.04, 0, def.beam * 0.85, 0.08, def.length * 0.8, '#a97a4a'); box(0.3, def.deckY + 0.5, -0.6, 0.35, 1, 0.35, '#f6c12d');
const lid = new THREE.Mesh(new THREE.PlaneGeometry(def.beam * 0.85, def.length * 0.8), new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true, depthWrite: true, side: THREE.DoubleSide })); lid.rotation.x = -Math.PI / 2; lid.position.y = def.gunwaleY; lid.renderOrder = 2; boat.add(lid);
if (showBoat) scene.add(boat);
const post = new THREE.Mesh(new THREE.BoxGeometry(0.4, 6, 0.4), mat('#eeeeee')); post.position.set(-14, 1, -26); if (q.has('post')) scene.add(post);
const env: EnvState = { t: num('t', 100), sea: num('sea', 0.8), day: num('day', 0.2), storm: num('storm', 0), region: num('region', 0), boatKind: kind, boatSpeed: num('speed', 0), boatVisible: showBoat, boat: { p: [0, 0, 0], q: [0, 0, 0, 1], water: 0, hull: 1, engine: true, throttle: num('speed', 0) / 6, rudder: 0, capsized: false, right: 0, heel: 0, hold: 0 } };
// Overlegg (falsk hånd) for å teste render(overlay)
const oS = new THREE.Scene(), oC = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.01, 10); oS.add(new THREE.HemisphereLight(0xffffff, 0x446688, 2)); const hand = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.3), mat('#f0b48a')); hand.position.set(0.32, -0.28, -0.7); hand.rotation.set(-1, 0, 0.3); oS.add(hand);
let yaw = num('yaw', 0) * Math.PI / 180, pitch = num('pitch', 0) * Math.PI / 180, bx = num('bx', 0), bz = num('bz', 0), byaw = num('byaw', 0) * Math.PI / 180, last = 0, free = q.has('play'), frames = 0, warm = num('warm', 0), step = num('step', 0);
const up = new THREE.Vector3(0, 1, 0), nv = new THREE.Vector3(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
// Brottsjø: rogue=høyde, rd=meter fra båten til kammen, rspeed=fart mot båten, rang=vinkel ut fra blikket, rc=sidelengs
let roll = 0;
function rogue(dt: number) { roll += num('rspeed', 0) * dt; const a = yaw + num('rang', 0) * Math.PI / 180, dx = Math.sin(a), dz = Math.cos(a); env.rogue = W.rogue = { dx, dz, d: dx * bx + dz * bz - num('rd', 16) + roll, c: -dz * bx + dx * bz + num('rc', 0), h: num('rogue', 2.4) }; }
function place(dt: number) {
  if (q.has('rogue')) rogue(dt);
  byaw += num('turn', 0) * dt; bx -= Math.sin(byaw) * env.boatSpeed * dt; bz -= Math.cos(byaw) * env.boatSpeed * dt; const y = waterHeight(W, bx, bz, env.t, env.sea), n = waterNormal(W, bx, bz, env.t, env.sea, 1.4);
  qa.setFromUnitVectors(up, nv.fromArray(n)); qb.setFromAxisAngle(up, byaw); qa.multiply(qb); env.boat.p = [bx, y - 0.02, bz]; env.boat.q = [qa.x, qa.y, qa.z, qa.w]; boat.position.fromArray(env.boat.p); boat.quaternion.copy(qa);
  if (q.has('sun')) { const s = E.mood; yaw = Math.atan2(-s.keyDir.x, -s.keyDir.z) + num('sun', 0) * Math.PI / 180; }
  // Søk etter kam eller dal hvis testen ber om det
  let cx = bx + num('cx', 0), cz = bz + num('cz', showBoat ? 0.9 : 0); const want = q.get('at');
  if (want) { let best = want === 'kam' ? -99 : 99; for (let i = 0; i < 900; i++) { const x = (i % 30) * 4 - 60, z = Math.floor(i / 30) * 4 - 60, h = waterHeight(W, x, z, env.t, env.sea); if (want === 'kam' ? h > best : h < best) { best = h; cx = x; cz = z; } } }
  const eye = q.has('abs') ? num('abs', 2) : (want || !showBoat ? waterHeight(W, cx, cz, env.t, env.sea) : y) + num('h', 1.5); camera.position.set(cx, eye, cz); camera.rotation.set(pitch, yaw, 0); discs();
}
let discs = () => {};
if (q.has('discs')) { const G = new THREE.CylinderGeometry(0.5, 0.5, 0.04, 20), M = mat('#ff3030'); const ds: THREE.Mesh[] = []; for (let i = 0; i < 225; i++) { const m = new THREE.Mesh(G, M); m.position.set((i % 15 - 7) * 2.2, 0, (Math.floor(i / 15) - 7) * 2.2); scene.add(m); ds.push(m); } const f = () => { for (const m of ds) { m.position.y = waterHeight(W, m.position.x, m.position.z, env.t, env.sea) + num('lift', 0.02); m.quaternion.setFromUnitVectors(up, nv.fromArray(waterNormal(W, m.position.x, m.position.z, env.t, env.sea, 0.3))); } }; discs = f; }
const g = window as unknown as Record<string, unknown>; g.E = E; g.env = env; g.renderer = renderer; g.camera = camera; g.THREE = THREE; g.look = (y: number, p: number) => { yaw = y; pitch = p; };
const hud = document.querySelector('pre')!; let acc = 0, cnt = 0;
function tick(now: number) { const real = Math.min(0.1, (now - last) / 1000 || 0.016); last = now; const dt = step || real; if (!q.has('freeze')) env.t += dt; if (q.has('cycle')) env.day = (env.day + dt / num('cycle', 60)) % 1; place(dt); E.update(env, dt); place(0); E.render(q.has('hand') ? { scene: oS, camera: oC } : undefined);
  frames++; acc += real; cnt++; if (acc > 0.5) { if (free) hud.textContent = `${(cnt / acc).toFixed(0)} fps  day ${env.day.toFixed(2)}`; acc = cnt = 0; } if (!g.halt) requestAnimationFrame(tick); }
g.tick = (dt: number) => { env.t += dt; place(dt); E.update(env, dt); place(0); E.render(); };
g.gpu = async (n = 60) => { // GPU-tid per bilde i ms
  const gl = renderer.getContext() as WebGL2RenderingContext, ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'); g.halt = true; await new Promise((r) => setTimeout(r, 200)); const out: number[] = []; const X = E as unknown as { sky: { work(r: unknown, f: unknown): boolean }; fs: unknown }; while (X.sky.work(renderer, X.fs)) { gl.finish(); await new Promise((r) => setTimeout(r, 5)); }
  for (let i = 0; i < n; i++) { const Q = gl.createQuery()!; if (ext) gl.beginQuery(ext.TIME_ELAPSED_EXT, Q); (g.tick as (d: number) => void)(1 / 60); if (ext) gl.endQuery(ext.TIME_ELAPSED_EXT); gl.flush(); if (!ext) continue; for (let k = 0; k < 400 && !gl.getQueryParameter(Q, gl.QUERY_RESULT_AVAILABLE); k++) await new Promise((r) => setTimeout(r, 1)); out.push(gl.getQueryParameter(Q, gl.QUERY_RESULT) / 1e6); }
  out.sort((a, b) => a - b); return q.has('igpu') ? out[out.length >> 1] : { median: out[out.length >> 1], p90: out[Math.floor(out.length * 0.9)], calls: renderer.info.render.calls, gpu: gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')!.UNMASKED_RENDERER_WEBGL) };
};
g.pop = (n = 240, dt = 1 / 60) => { // ser etter hopp: snittforskjell mellom bilder på rad, og andrederiverte av den
  const gl = renderer.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, A = new Uint8Array(w * h * 4), B = new Uint8Array(w * h * 4), d: number[] = []; g.halt = true;
  for (let i = 0; i < n; i++) { (g.tick as (d: number) => void)(dt); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, i & 1 ? A : B); if (i) { let s = 0; for (let k = 1; k < A.length; k += 4) s += Math.abs(A[k]! - B[k]!); d.push(s / (w * h)); } }
  let worst = 0, at = 0; for (let i = 1; i < d.length - 1; i++) { const x = d[i]! / ((d[i - 1]! + d[i + 1]!) / 2 + 0.01); if (x > worst) { worst = x; at = i; } } const s = [...d].sort((a, b) => a - b); return { median: s[s.length >> 1], max: s[s.length - 1], worstSpike: worst, at };
};
g.cracks = (n = 60) => { // teller hull i havet: rosa bakgrunn uten himmel, sett rett ned langs og på tvers av ringene
  const X = E as unknown as { sky: { mesh: THREE.Mesh }; islands: { mesh: THREE.Mesh }; parts: { mesh: THREE.Mesh }; bg: THREE.Color }, gl = renderer.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, A = new Uint8Array(w * h * 4); g.halt = true; X.sky.mesh.visible = X.islands.mesh.visible = false; X.bg.setRGB(20, 0, 0); let bad = 0, worst = 0;
  for (let i = 0; i < n; i++) { bx += 0.37; bz += 0.23; (g.tick as (d: number) => void)(1 / 60); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, A); let c = 0; for (let k = 0; k < A.length; k += 4) if (A[k]! > 180 && A[k + 1]! < A[k]! * 0.75) c++; bad += c; worst = Math.max(worst, c); } X.bg.setRGB(0, 0, 0); X.sky.mesh.visible = true; return { holes: bad, worst };
};
addEventListener('resize', () => E.resize(innerWidth, innerHeight));
if (free) { addEventListener('mousemove', (e) => { if (e.buttons) { yaw -= e.movementX * 0.004; pitch -= e.movementY * 0.004; } }); addEventListener('keydown', (e) => { if (e.key === 'l') E.lightning(); if (e.key === 'e') E.explosion([bx - Math.sin(yaw) * 9, 0, bz - Math.cos(yaw) * 9]); if (e.key === 's') E.splash([bx - Math.sin(yaw) * 5, 0, bz - Math.cos(yaw) * 5], 3); if (e.key === 'q') env.day = (env.day + 0.05) % 1; if (e.key === 'r') env.storm = env.storm > 0.5 ? 0 : 1; if (e.key === '1' || e.key === '2' || e.key === '3') env.region = Number(e.key) - 1; }); }
for (let i = 0; i < warm * 60; i++) { env.t += 1 / 60; place(1 / 60); E.update(env, 1 / 60); }
if (q.has('dbg')) { // dbg=uttrykk: vis en mellomverdi fra havshaderen, f.eks. dbg=vec3(cov)
  E.update(env, 0.016); for (const m of (E as unknown as { ocean: { group: THREE.Group } }).ocean.group.children as THREE.Mesh[]) { const x = m.material as THREE.ShaderMaterial; x.fragmentShader = x.fragmentShader.replace('gl_FragColor=vec4(min(c,vec3(24.)),al);', `gl_FragColor=vec4(${q.get('dbg')},1.);`); x.needsUpdate = true; }
}
if (q.has('tex')) { // vis støyteksturene: tex=ripple|foam|ice|cloud
  const X = E as unknown as { tex: Record<string, THREE.Texture>; su: { uCloudTex: { value: THREE.Texture } }; fs: FsPass }; E.update(env, 0.016); const n = q.get('tex')!, T = n === 'cloud' ? X.su.uCloudTex.value : X.tex[n]!;
  const m = fsMat(n === 'cloud' ? 'uniform sampler2D T; void main(){ vec2 u=vec2(vUv.x,fract(vUv.y*2.)); vec4 c=texture2D(T,u); gl_FragColor=vec4(vUv.y>.5?c.rgb:vec3(c.a),1.); }' : `uniform sampler2D T; void main(){ vec2 u=vUv*2.; vec4 c=texture2D(T,fract(u)*${num('z', 1).toFixed(2)}); ${n === 'ripple' ? 'c.rg=c.rg*.03+.5; c.a=c.a*.5+.5;' : ''} float v=u.y>1.?(u.x<1.?c.r:c.g):(u.x<1.?c.b:c.a); gl_FragColor=vec4(vec3(v),1.); }`, { T: { value: T } });
  X.fs.draw(renderer, m, null); g.halt = true; g.ready = 1;
} else {
E.update(env, 0.016); place(0); E.render(); g.ready = performance.now() - t0; requestAnimationFrame(tick); }
