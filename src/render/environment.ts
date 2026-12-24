import * as THREE from 'three';
import type { EnvironmentApi, EnvState, Quality } from './api';
import { BOATS, halfWidth } from '../sim/boats';
import { Rng, type Vec3 } from '../sim/math';
import { rogueL, swell } from '../sim/waves';
import { bakeTextures, floatRT, FsPass, type Textures } from './env/bake';
import { Field } from './env/field';
import { Islands } from './env/islands';
import { Ocean } from './env/ocean';
import { Halo, mistMood } from './env/mist';
import { Mood } from './env/palette';
import { Bolts, Particles, Rain } from './env/particles';
import { Post } from './env/post';
import { makeSkyUniforms, Sky } from './env/sky';
import { Spectrum } from './env/spectrum';
import { Foam, Grab, Heights } from './env/water';
import { WaveSampler } from './env/wavecpu';

const Q = {
  lav: { clouds: 1024, field: 192, shadow: 0, parts: 450, rain: 500, crown: 0, probes: 6 },
  middels: { clouds: 2048, field: 384, shadow: 1024, parts: 1000, rain: 1400, crown: 260, probes: 14 },
  hoy: { clouds: 4096, field: 512, shadow: 2048, parts: 1800, rain: 3000, crown: 700, probes: 24 },
} satisfies Record<Quality, object>;
const FIELD_M = 84; // meter rundt båten med levende kjølvann
interface Zap { from: THREE.Vector3; to: THREE.Vector3[]; n: number; life: number }

export class Environment implements EnvironmentApi {
  /** Skrus av når testsiden vil måle uten at oppløsningen endrer seg */
  autoScale = true;
  readonly mood = new Mood(); readonly waves: WaveSampler;
  private fs = new FsPass(); private tex: Textures; private su = makeSkyUniforms(); private sky: Sky; private ocean: Ocean; private islands: Islands; private field!: Field; private parts!: Particles; private rain!: Rain; private bolts = new Bolts(); private halo = new Halo(); private mist = 0; readonly post: Post;
  private sun = new THREE.DirectionalLight(0xffffff, 3); private hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1); private fog = new THREE.FogExp2(0xffffff, 0.001); private bg = new THREE.Color(0, 0, 0);
  private rng = new Rng(1234); private region = -1; private env: EnvState | null = null; private az0 = 0; private flash = 0; private flashT = 9; private boltDir = new THREE.Vector3(1, 0, 0); private boltSeed = 1; private boltDist = 600;
  private zaps: Zap[] = Array.from({ length: 6 }, () => ({ from: new THREE.Vector3(), to: Array.from({ length: 12 }, () => new THREE.Vector3()), n: 0, life: 0 }));
  private under = 0; private rainK = 0; private wasUnder = false; private wet = 0; private lit = new THREE.Color(); private tmpC = new THREE.Color(); private v = new THREE.Vector3(); private v2 = new THREE.Vector3(); private boatRestX = 0; private boatRestZ = 0; private lastY = 0; private heave = 0; private slow = 0; private avg = 0; private windX = 0; private windZ = 0; private bowT = 0; private uCam = new THREE.Vector3(); private mat4 = new THREE.Matrix4();
  private flt = 2; private spec!: Spectrum; private foam!: Foam; private heights!: Heights; private grab: Grab; private grabbed: THREE.WebGLRenderTarget | null = null; private fdt = 0; private edge = 0.5; private foamAmt = 1;
  private boatPos = new THREE.Vector3(); private boatQ = new THREE.Quaternion(); private qInv = new THREE.Quaternion(); private cos = 1; private sin = 0; private W = 1; private H = 1;

  constructor(private renderer: THREE.WebGLRenderer, private scene: THREE.Scene, private camera: THREE.PerspectiveCamera, private seed: number, private quality: Quality) {
    renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.info.autoReset = true;
    if (camera.far < 6000) { camera.far = 6000; camera.updateProjectionMatrix(); }
    this.waves = new WaveSampler(seed); this.tex = bakeTextures(renderer, this.fs); this.su.uFoamTex.value = this.tex.foam;
    this.sky = new Sky(this.su, this.tex); this.ocean = new Ocean(this.su, this.tex); this.ocean.u.uCloudLod = this.sky.cloudLod; this.islands = new Islands(this.su); this.post = new Post(renderer, this.fs, this.tex.foam); this.grab = new Grab(renderer); this.flt = floatRT(renderer); if (!this.flt) this.sky.probe.texture.type = THREE.UnsignedByteType; this.ocean.before = () => this.grab.take(this.post.scene); this.ocean.u.uProbe!.value = this.sky.probe.texture;
    scene.add(this.sky.mesh, this.islands.mesh, this.islands.beam, this.ocean.group, this.bolts.mesh, this.halo.mesh, this.sun, this.sun.target, this.hemi); scene.fog = this.fog; scene.background = null;
    this.sun.shadow.camera.near = 1; this.sun.shadow.camera.far = 60; this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.025; this.sun.name = 'sol';
    const s = renderer.getSize(new THREE.Vector2()); this.W = s.x; this.H = s.y; this.setSeed(seed); this.setQuality(quality);
  }

  setSeed(seed: number) { this.seed = seed; this.waves.setSeed(seed); this.az0 = Math.atan2(this.waves.mainZ, this.waves.mainX) + new Rng(seed ^ 0x51).range(-0.5, 0.5); this.spec?.seed(seed, this.waves.mainX, this.waves.mainZ); this.foam?.reset(); if (this.region >= 0) this.dress(); }
  setQuality(q: Quality) {
    this.quality = q; const c = Q[q]; this.post.dyn = 1; this.slow = 0; this.avg = 0;
    this.spec?.dispose(); this.spec = new Spectrum(this.renderer, q); this.spec.seed(this.seed, this.waves.mainX, this.waves.mainZ); const o = this.ocean.u; o.uFa!.value = this.spec.tex.a; o.uFb!.value = this.spec.tex.b; o.uCas!.value = this.spec.cas; o.uSpecN!.value = this.spec.n; o.uCasV!.value.copy(this.spec.varians); o.uCasK!.value.copy(this.spec.topp);
    this.heights?.dispose(); this.heights = new Heights(q, o); o.uHm!.value = this.heights.rt.texture; o.uHc!.value = this.heights.center; o.uHs!.value = this.heights.span;
    this.foam?.dispose(); this.foam = new Foam(q, o, this.tex.wisp); o.uFoC!.value = this.foam.center; o.uFoS!.value = this.foam.span;
    this.field?.dispose(); this.field = new Field(c.field, FIELD_M, this.tex.foam);
    if (this.parts) { this.scene.remove(this.parts.mesh); this.parts.dispose(); } this.parts = new Particles(c.parts); this.scene.add(this.parts.mesh);
    if (this.rain) { this.scene.remove(this.rain.group); this.rain.dispose(); } this.rain = new Rain(c.rain, Math.max(1, c.crown), this.ocean.u); this.rain.group.children[1]!.visible = c.crown > 0; this.scene.add(this.rain.group);
    // Lyset kaster alltid skygge på papiret. Skrus det av, må alle materialer i spillet bygges på nytt (200 ms). På lav tegnes kartet bare aldri.
    const sh = this.sun.shadow, on = c.shadow > 0; this.sun.castShadow = true; sh.autoUpdate = on; sh.needsUpdate = true; sh.intensity = on ? 1 : 0; const size = on ? c.shadow : 16; if (sh.mapSize.x !== size) { sh.mapSize.set(size, size); sh.map?.depthTexture?.dispose(); sh.map?.dispose(); sh.map = null; }
    this.sky.mat.uniforms.uAurN!.value = q === 'lav' ? 5 : q === 'middels' ? 10 : 18; this.su.uMistN.value = q === 'lav' ? 3 : 5; this.cold = true;
    this.ocean.build(q, this.region === 2); this.post.configure(q, this.W, this.H); if (this.region >= 0) this.dress();
  }
  resize(w: number, h: number) { this.W = Math.max(1, w); this.H = Math.max(1, h); this.camera.aspect = this.W / this.H; this.camera.updateProjectionMatrix(); this.post.configure(this.quality, this.W, this.H); }

  /** Skyer, øyer og farvannsspesifikt for frø og farvann */
  private dress() { this.mood.compute(0.2, 0, this.region, this.az0); const l = this.mood.look; this.sky.bake(this.renderer, this.fs, this.seed, this.region, l.cover, l.cloudScale, Q[this.quality].clouds); this.islands.build(this.seed, this.region); }

  update(env: EnvState, dt: number) {
    dt = Math.min(dt, 0.1); this.env = env; const m = this.mood, w = this.waves, t = env.t, su = this.su, o = this.ocean.u;
    if (env.region !== this.region) { const ice = (env.region === 2) !== (this.region === 2); this.region = env.region; if (ice) this.ocean.build(this.quality, env.region === 2); this.dress(); }
    m.compute(env.day, env.storm, env.region, this.az0); const mk = this.mist = Math.min(1, Math.max(0, env.fog ?? 0)); mistMood(m, mk, su, t, w.mainX, w.mainZ); w.t = t; w.sea = env.sea; w.rogue = env.rogue && env.rogue.h > 0.01 ? env.rogue : null;

    // Lyn: to raske blink og en hale
    this.flashT += dt; const ft = this.flashT; this.flash = ft < 1.2 ? Math.max(ft < 0.07 ? 0.8 : 0, ft > 0.13 && ft < 0.19 ? 0.75 : 0, ft > 0.26 ? Math.exp(-(ft - 0.26) * 7) * 0.8 : 0.12) : 0;

    // Himmel
    su.uZen.value.copy(m.c.zen); su.uMid.value.copy(m.c.mid); su.uHor.value.copy(m.c.hor); su.uGlow.value.copy(m.c.glow); su.uCloudL.value.copy(m.c.cloud); su.uCloudS.value.copy(m.c.shade); su.uSunCol.value.copy(m.c.sun);
    su.uSunDir.value.copy(m.sunDir); su.uKeyDir.value.copy(m.keyDir); su.uGlowDir.value.copy(m.night > 0.55 ? m.moonDir : m.sunDir); if (su.uGlowDir.value.y < 0.01) { su.uGlowDir.value.y = 0.01; su.uGlowDir.value.normalize(); }
    su.uCloudRot.value = (t * 0.00022) % 1; su.uCeil.value.set((t * 0.0035) % 1000, (t * 0.0021) % 1000); su.uStorm.value = env.storm; su.uNight.value = m.night; su.uFlash.value = this.flash; su.uFlashDir.value.copy(this.boltDir); su.uKeyI.value = m.sunI;
    this.sky.work(this.renderer, this.fs); this.sky.apply(m, t); this.sky.mat.uniforms.uLod!.value = Math.max(0, Math.log2(900 / this.post.sceneH));

    // Lys til alt annet i scenen
    this.boatPos.fromArray(env.boat.p); this.boatQ.fromArray(env.boat.q); const foc = env.boatVisible ? this.boatPos : this.camera.position;
    this.sun.color.copy(m.c.sun); this.sun.intensity = m.sunI + this.flash * 2; this.hemi.color.copy(m.c.hemiS); this.hemi.groundColor.copy(m.c.hemiG); this.hemi.intensity = m.hemiI * (1 - 0.18 * env.storm) + this.flash * 3.2;
    if (this.sun.castShadow) {
      const ext = env.boatKind === 'sjark' ? 7.5 : 4.5, sc = this.sun.shadow.camera; if (sc.right !== ext) { sc.left = -ext; sc.right = ext; sc.top = ext; sc.bottom = -ext; sc.updateProjectionMatrix(); this.sun.shadow.radius = 2.2; }
    }
    this.sun.position.copy(foc).addScaledVector(m.keyDir, 28); this.sun.target.position.copy(foc);
    this.lit.copy(m.c.hemiS).multiplyScalar(this.hemi.intensity * 0.36).add(this.tmpC.copy(m.c.sun).multiplyScalar(m.sunI * 0.26)); // omgivelser for skum og sprut
    this.parts.mat.uniforms.uLit!.value.copy(this.lit).multiply(this.tmpC.copy(m.c.foam).lerp(WHITE, 0.4)).multiplyScalar(1 - 0.48 * m.night); if (mk > 0) this.parts.mat.uniforms.uLit!.value.lerp(this.tmpC.copy(su.uMistC.value).multiplyScalar(1.7), 0.85 * mk);

    // Hav
    this.ocean.setWaves(w); const amb = o.uAmb!.value as THREE.Color; amb.copy(m.c.hemiS).lerp(m.c.hemiG, 0.12).multiplyScalar(this.hemi.intensity * 0.33);
    o.uDeepC!.value.copy(m.c.deep); o.uWaterC!.value.copy(m.c.water); o.uShalC!.value.copy(m.c.shal); o.uFoamC!.value.copy(m.c.foam); o.uSunI!.value = m.sunI; o.uWarm!.value = m.warm; o.uTime!.value = t % 1000;
    const g = swell(env.sea), rip = m.look.rip * (1 + 0.2 * env.storm), cas = this.spec.cas; cas[0]!.w = rip * g; cas[1]!.w = rip * (0.42 + 0.58 * g); cas[2]!.w = rip * (0.55 + 0.45 * g);
    // Bølgene bryter der flata er uvanlig sammenpresset til denne sjøen å være
    const vr = this.spec.varians, sig = Math.sqrt((o.uVarL!.value as number) + vr.x * cas[0]!.w ** 2 + vr.y * cas[1]!.w ** 2); this.edge = 1 - (1.23 + 0.10 * Math.max(0, 0.8 - env.sea) - 0.10 * env.storm) * sig; this.foamAmt = m.look.foam; o.uEdge!.value = this.edge; o.uFoamK!.value = 1; o.uExt!.value.set(1.5, 0.44, 0.41);
    o.uFogD!.value = 0.00062 * m.fog; o.uIceK!.value = env.region === 2 ? 1 : 0; o.uRain!.value = this.rainK = Math.min(1, Math.max(0, env.storm - 0.3) / 0.55); o.uNear!.value.set(env.boat.p[0], env.boat.p[2], 11, 32); this.fdt = Math.min(0.12, this.fdt + dt);
    this.parts.mat.uniforms.uFogK!.value = 0.042 * mk ** 0.85;
    this.islands.mat.uniforms.uAmb!.value.copy(amb); this.islands.mat.uniforms.uSunI!.value = m.sunI; this.islands.mat.uniforms.uHaze!.value = 0.00052 * m.fog;

    // Båten: skum, kjølvann, skygge og lanterne
    const def = BOATS[env.boatKind], hx = 2 * (env.boat.q[0] * env.boat.q[2] + env.boat.q[1] * env.boat.q[3]), hz = 1 - 2 * (env.boat.q[0] ** 2 + env.boat.q[1] ** 2), hl = Math.hypot(hx, hz) || 1; // akterover i verden
    this.cos = hz / hl; this.sin = hx / hl; const by = w.height(env.boat.p[0], env.boat.p[2]); this.boatRestX = env.boat.p[0] - w.dx; this.boatRestZ = env.boat.p[2] - w.dz;
    const rel = env.boat.p[1] - by; if (dt > 0) this.heave += ((rel - this.lastY) / dt - this.heave) * Math.min(1, dt * 10); this.lastY = rel;
    this.field.mat.uniforms.uHull!.value.set(def.length / 2, def.beam / 2);
    const afloat = env.boatVisible && rel > -1.2 && rel < 1.6;
    if (this.flt) this.field.step(this.renderer, this.fs, dt, this.boatRestX, this.boatRestZ, this.cos, this.sin, afloat, env.boatSpeed, env.boat.engine ? env.boat.throttle : 0, this.heave);
    o.uField!.value = this.field.texture; o.uFieldC!.value.copy(this.field.center); o.uFieldS!.value = FIELD_M; o.uFieldT!.value = 1 / this.field.n;
    o.uBoat!.value.set(env.boat.p[0], env.boat.p[2], this.cos, this.sin); o.uHull!.value.set(def.length / 2, def.beam / 2, def.gunwaleY, afloat && !env.boat.capsized ? 1 : 0); this.mat4.compose(this.boatPos, this.boatQ, ONE); o.uHullM!.value.copy(this.mat4).invert(); o.uBoatS!.value.set(this.boatPos.x, this.boatPos.y + 0.8, this.boatPos.z, env.boatVisible ? def.length / 2 + 0.7 : 0);
    const lp = def.lights[0]!; this.v.set(lp[0], lp[1], lp[2]).applyQuaternion(this.boatQ).add(this.boatPos); o.uLampP!.value.copy(this.v); o.uLampI!.value = env.boatVisible && !env.boat.capsized ? Math.max(m.night, 0.5 * env.storm, 0.6 * mk) * (0.92 + 0.08 * Math.sin(t * 9)) : 0;
    this.halo.begin(mk); if (mk > 0) for (const l of def.lights) this.halo.add(this.v.set(l[0], l[1], l[2]).applyQuaternion(this.boatQ).add(this.boatPos), o.uLampI!.value); this.halo.end();

    // Vind og partikler
    const wind = 2.5 + env.sea * 3 + env.storm * 7; this.windX = w.mainX * wind; this.windZ = w.mainZ * wind; this.parts.wx = this.windX; this.parts.wz = this.windZ;
    this.spray(env, dt, def.length / 2, def.beam / 2); this.breaker(env, dt, def.length / 2, def.beam / 2, def.gunwaleY); this.parts.update(dt);
    this.rain.update(dt, t, this.under > 0.5 ? 0 : this.rainK, this.windX * 0.9, this.windZ * 0.9, this.lit, 0.42 + this.flash * 0.6);
    this.electric(dt);
    this.wet = Math.max(0, this.wet - dt * 0.55);
    // Oppløsningen senkes hvis maskinen sliter over tid
    if (this.autoScale && this.quality !== 'hoy' && dt > 0 && dt < 0.09) { this.avg += (dt - this.avg) * 0.02; if (this.avg > 0.0205) this.slow += dt; else this.slow = Math.max(0, this.slow - dt); if (this.slow > 3 && this.post.dyn > 0.62) { this.slow = -3; this.post.setDyn(this.post.dyn - 0.12); } }
  }

  private crestAt(x: number, z: number) { this.waves.displace(x, z); return this.waves.fold; }
  private spray(env: EnvState, dt: number, hl: number, hb: number) {
    const w = this.waves, r = this.rng, p = this.parts, cam = this.camera.position, sea = env.sea, wl = Math.hypot(this.windX, this.windZ) || 1, ux = this.windX / wl, uz = this.windZ / wl;
    // Sprut som rives av kammene nær kameraet
    if (sea > 0.25 && this.under < 0.5) {
      const n = Q[this.quality].probes, th = 0.40 - 0.08 * Math.min(1, env.storm), room = p.max * 0.72;
      for (let i = 0; i < n && p.count < room; i++) {
        const a = r.range(0, 6.283), d = 5 + Math.pow(r.next(), 1.25) * 85, x = cam.x + Math.cos(a) * d, z = cam.z + Math.sin(a) * d, f = this.crestAt(x, z); if (f < th) continue;
        const wx = x + w.dx, wy = w.dy, wz = z + w.dz; if (Math.hypot(wx - this.boatPos.x, wz - this.boatPos.z) < hl + 1.5) continue;
        const k = Math.min(1.7, (f - th) / 0.12 + 0.3) * Math.min(1.35, 0.45 + sea); if (r.next() > 0.35 + k) continue;
        // En revne av sprut langs kammen, kastet frem og opp av vinden
        const px = -uz, pz = ux, m = 4 + Math.floor((6 - 3 * env.storm) * k), big = 1 + smoothD(d) * 0.9;
        const v0 = r.range(1.8, 4) * (0.6 + k * 0.5), h0 = r.range(0.3, 0.85); for (let j = 0; j < m; j++) { const e = m > 1 ? (j / (m - 1)) * 2 - 1 : 0, s = e * 1.8 * (0.8 + k) + r.range(-0.12, 0.12), v = v0 * r.range(0.9, 1.1), h = h0 * (1 - 0.6 * e * e) * r.range(0.85, 1.15), tk = 1 - 0.65 * e * e; const q = wx + px * s, y2 = wz + pz * s; this.crestAt(q - w.dx, y2 - w.dz); p.spawn(r.chance(0.6) ? 1 : 6, q, w.dy + r.range(-0.08, 0.12), y2, ux * v * 1.3 + r.range(-0.4, 0.4), (0.3 + h * h * 2.6) * (0.55 + k * 0.5), uz * v * 1.3 + r.range(-0.4, 0.4), r.range(0.30, 0.44) * tk * (0.7 + k * 0.45) * big, r.range(0.7, 1.1), 1, 1, 1, r.range(0.5, 0.8) * tk * (1 - 0.3 * env.storm), 0.8, 0.8, 4.6, 0.18 + 0.06 * env.storm, 0, r.range(0, 6.3)); }
        if (sea > 0.45) p.spawn(7, wx, wy + 0.2, wz, ux * 4.5, 0.7, uz * 4.5, (0.9 + k) * big, r.range(0.9, 1.7), 1, 1, 1, 0.4, 1.5, 0.4, 0.4, 0, 0, r.range(0, 6.3));
      }
    }
    // Stormfokk som jager lavt over vannet
    if (env.storm > 0.15 && r.next() < env.storm * dt * 26) { const a = r.range(0, 6.283), d = r.range(5, 34), x = cam.x + Math.cos(a) * d - ux * 6, z = cam.z + Math.sin(a) * d - uz * 6; w.displace(x, z); p.spawn(r.chance(0.55) ? 7 : 1, x + w.dx, w.dy + r.range(0.2, 0.9), z + w.dz, ux * 11, 0.5, uz * 11, r.range(0.7, 1.7), r.range(0.7, 1.3), 1, 1, 1, r.range(0.14, 0.32), 1.3, 0.5, 0.5, 0, 0, r.range(0, 6.3)); }
    // Baugsprut
    if (env.boatVisible && !env.boat.capsized) {
      const sp = env.boatSpeed, slam = Math.max(0, -this.heave - 0.35); this.bowT += dt * (Math.max(0, sp - 1.6) * 7 + slam * 34);
      let c = 0; while (this.bowT > 1 && c++ < 6) { this.bowT -= 1; const s = r.chance(0.5) ? 1 : -1, z = -hl * r.range(0.45, 0.95), x = s * hb * 0.95 * Math.sqrt(Math.max(0.05, 1 - (-z / hl) ** 2.6)); this.v.set(x, 0.1, z).applyQuaternion(this.boatQ).add(this.boatPos); this.v2.set(s * r.range(1, 2.4), 0, -r.range(0, 1)).applyQuaternion(this.boatQ); const e = 0.5 + sp * 0.12 + slam * 0.6;
        p.spawn(r.chance(0.7) ? 1 : 6, this.v.x, this.v.y, this.v.z, this.v2.x * e + ux, r.range(1.2, 2.8) * e, this.v2.z * e + uz, r.range(0.14, 0.34) * (0.8 + e * 0.4), r.range(0.45, 0.85), 1, 1, 1, 0.85, 0.6, 0.6, 8, 0, 0, r.range(0, 6.3)); }
      if (this.bowT > 6) this.bowT = 0;
    }
  }

  private rogueD = NaN; private rogueS = NaN; private rogueT = 0;
  /** Brottsjøen: røyk som blåser av toppen, og én svær dusj over ripa i det kammen treffer båten. */
  private breaker(env: EnvState, dt: number, hl: number, hb: number, gun: number) {
    const w = this.waves, g = w.rogue, r = this.rng, p = this.parts, cam = this.camera.position; if (!g || dt <= 0) { this.rogueD = this.rogueS = NaN; return; }
    const sp = Number.isNaN(this.rogueD) ? 0 : Math.min(16, Math.max(0, (g.d - this.rogueD) / dt)); this.rogueD = g.d;
    const cu = g.dx * cam.x + g.dz * cam.z, cv = -g.dz * cam.x + g.dx * cam.z, away = Math.abs(cu - g.d);
    if (away < 170 && this.under < 0.5) {
      const reach = 16 + away * 0.75; this.rogueT = Math.min(24, this.rogueT + dt * Q[this.quality].probes * 17); const big = 0.8 + Math.min(1.6, away / 60), big0 = big;
      let v0 = 0, f0 = 0, n0 = 0; while (this.rogueT > 1) { this.rogueT -= 1; if (p.count > p.max * 0.86) continue; if (n0-- <= 0) { n0 = 4; v0 = cv + r.range(-reach, reach); f0 = r.range(0.4, 0.8); } const v = v0 + n0 * 0.5 * big0 + r.range(-0.15, 0.15), e = Math.exp(-(((v - g.c) / 60) ** 2)) * g.h; if (e < 0.5 || r.next() > e * 0.7 * Math.min(1, (e / 1.7) ** 3)) continue; // lave rygger ryker nesten ikke
        const u = g.d + r.range(-0.6, 1.6), x = g.dx * u - g.dz * v, z = g.dz * u + g.dx * v; w.displace(x, z); const k = Math.min(1.5, e / 2), f = sp * f0 * r.range(0.92, 1.08), n = r.next();
        p.spawn(n < 0.16 ? 1 : n < 0.60 ? 6 : 7, x + w.dx, w.dy + 0.05, z + w.dz, g.dx * f + r.range(-0.8, 0.8), (0.5 + r.next() ** 2 * 4.2) * k, g.dz * f + r.range(-0.8, 0.8), r.range(0.32, 0.60) * k * big, r.range(0.6, 1.2), 1, 1, 1, n < 0.60 ? 0.75 : 0.34, n < 0.60 ? 0.9 : 1.4, 0.7, 6, n < 0.60 ? 0.2 : 0, 0, r.range(0, 6.3)); }
    }
    const s = (g.dx * this.boatRestX + g.dz * this.boatRestZ - g.d) / rogueL(g.h), was = this.rogueS; this.rogueS = s; const e = g.h * Math.exp(-(((-g.dz * this.boatRestX + g.dx * this.boatRestZ - g.c) / 60) ** 2));
    if (!(was > 0.45 && s <= 0.45 && was - s < 1.5) || !env.boatVisible || e < 0.4) return; const lav = Math.min(1, (e / 1.8) ** 2);
    // Lo side: ripa som vender mot bølgen
    this.v2.set(-g.dx, 0, -g.dz).applyQuaternion(this.qInv.copy(this.boatQ).invert()); const lx = this.v2.x, lz = this.v2.z, k = Math.min(1.5, 0.45 + e * 0.4), n = Math.floor(Math.min(190, Math.floor(p.max * 0.12) + 50) * lav);
    for (let i = 0; i < n; i++) { const a = r.range(-1.35, 1.35) + Math.atan2(lx * hl, lz * hb); this.v.set(Math.sin(a) * hb, gun * 0.7, Math.cos(a) * hl).applyQuaternion(this.boatQ).add(this.boatPos); const q = r.next(), f = r.range(0.8, 4.2) * k, up = (2.4 + r.next() * 5) * k;
      if (q < 0.22) p.spawn(0, this.v.x, this.v.y, this.v.z, g.dx * f + r.range(-0.7, 0.7), up * 0.8, g.dz * f + r.range(-0.7, 0.7), r.range(0.07, 0.2) * k, r.range(0.6, 1.2), 1, 1, 1, 0.8, 0.45, 0.6, 9.5, 0.09, 0, r.range(0, 6.3)); // tung skumdusj, synlig også helt inntil
      else if (q < 0.5) p.spawn(r.chance(0.7) ? 1 : 6, this.v.x, this.v.y, this.v.z, g.dx * f + r.range(-1, 1), up, g.dz * f + r.range(-1, 1), r.range(0.3, 0.75) * k, r.range(0.8, 1.5), 1, 1, 1, 0.95, 0.9, 0.5, 9, 0.04, 0, r.range(0, 6.3));
      else p.spawn(2, this.v.x, this.v.y, this.v.z, g.dx * f * 1.4 + r.range(-1.5, 1.5), up * 1.15, g.dz * f * 1.4 + r.range(-1.5, 1.5), r.range(0.009, 0.026), r.range(0.8, 1.6), 1.05, 1.12, 1.15, 0.95, 0, 0.12, 9.8, 0.5); }
    for (let i = -2; i <= 2; i++) this.field.stamp(this.boatRestX - g.dx * hb + this.sin * i * hl * 0.4, this.boatRestZ - g.dz * hb + this.cos * i * hl * 0.4, 0.8, 0.12, 0.9);
    if (cam.distanceTo(this.boatPos) < hl + 2) this.wet = Math.max(this.wet, 0.72);
  }

  splash(p: Vec3, size: number) {
    const r = this.rng, P = this.parts, s = Math.max(0.1, size), q = Math.sqrt(s), up = 1.6 + q * 2.6; this.waves.height(p[0], p[2]); const y = Math.abs(p[1] - this.waves.dy) < 1.5 + s ? this.waves.dy : p[1], rx = p[0] - this.waves.dx, rz = p[2] - this.waves.dz;
    this.field.stamp(rx, rz, 0.22 + s * 0.24, Math.min(0.9, 0.1 + s * 0.13), Math.min(1.1, 0.25 + s * 0.3)); if (s > 2) for (let i = 0; i < 5; i++) { const a = r.range(0, 6.3), d = s * 0.35; this.field.stamp(rx + Math.cos(a) * d, rz + Math.sin(a) * d, 0.3 + s * 0.1, 0.05, 0.8); }
    const n = Math.min(90, Math.floor(7 + s * 15));
    for (let i = 0; i < n; i++) { const a = r.range(0, 6.283), o = r.range(0.35, 1) * (0.8 + q * 0.9), k = r.next(); P.spawn(2, p[0] + Math.cos(a) * s * 0.08, y + 0.05, p[2] + Math.sin(a) * s * 0.08, Math.cos(a) * o, up * r.range(0.45, 1.15), Math.sin(a) * o, r.range(0.012, 0.03) * (1 + q * 0.55), 0.5 + up * 0.16, 1.05, 1.12, 1.15, 0.95, 0, 0.12, 9.8, 0.7 + k * 0.5); }
    const c = Math.min(34, Math.floor(3 + s * 4.5)); for (let i = 0; i < c; i++) { const a = r.range(0, 6.283), o = r.range(0.1, 0.8) * q; P.spawn(r.chance(0.6) ? 1 : 6, p[0], y + 0.1, p[2], Math.cos(a) * o, up * r.range(0.25, 0.85), Math.sin(a) * o, 0.09 + q * r.range(0.1, 0.26), r.range(0.45, 0.8) + q * 0.18, ...skygge(r), 0.85, 0.35 + q * 0.3, 0.7, 7.5, 0.16, 0, r.range(0, 6.3)); }
    if (s > 1.4) for (let i = 0; i < 5 + s; i++) { const a = r.range(0, 6.283); P.spawn(0, p[0], y + 0.15, p[2], Math.cos(a) * q * 0.7, up * r.range(0.1, 0.4), Math.sin(a) * q * 0.7, q * 0.24, r.range(0.6, 1.1), 1, 1, 1, 0.5, q * 0.75, 1.6, 2.4, 0, 0, r.range(0, 6.3)); }
    const cd = Math.hypot(p[0] - this.camera.position.x, p[1] - this.camera.position.y, p[2] - this.camera.position.z); if (cd < 1.2 + s * 0.7 && s > 0.8) this.wet = Math.min(1, this.wet + 0.35 + s * 0.06);
  }
  explosion(p: Vec3) {
    const r = this.rng, P = this.parts, [x, y, z] = p; this.splash(p, 7); this.blast = 0.4; this.blastP.set(x, y + 1, z);
    P.spawn(5, x, y + 0.8, z, 0, 0, 0, 3.4, 0.14, 1, 0.86, 0.6, 5, 8, 0, 0, 0, 1); P.spawn(4, x, y + 0.4, z, 0, 0, 0, 0.8, 0.42, 1, 0.8, 0.55, 1.3, 15, 0, 0, 0, 0.9);
    for (let i = 0; i < 26; i++) { const a = r.range(0, 6.283), h = r.next(); P.spawn(i % 3 ? 1 : 6, x + Math.cos(a) * 0.5, y + 0.2, z + Math.sin(a) * 0.5, Math.cos(a) * r.range(0.2, 1.8), 6 + h * 8, Math.sin(a) * r.range(0.2, 1.8), r.range(0.5, 1), r.range(1, 1.7), 1, 1, 1, 0.95, 1.1, 0.35, 9.8, 0.05, 0, r.range(0, 6.3)); }
    for (let i = 0; i < 34; i++) { const a = r.range(0, 6.283), e = r.range(0.1, 1.5), v = r.range(2, 9), c = r.next(); P.spawn(3, x, y + 0.4, z, Math.cos(a) * Math.cos(e) * v, Math.sin(e) * v * 1.1, Math.sin(a) * Math.cos(e) * v, r.range(0.35, 0.8), r.range(0.35, 0.8), 3.4, 0.7 + c * 1.5, 0.12 + c * 0.25, 0.95, 1.9, 3.2, -1.5, 0, 0.55, r.range(0, 6.3)); }
    for (let i = 0; i < 26; i++) { const a = r.range(0, 6.283), v = r.range(0.6, 3.4), g = r.range(0.1, 0.26); P.spawn(3, x + r.range(-0.6, 0.6), y + r.range(0.4, 1.6), z + r.range(-0.6, 0.6), Math.cos(a) * v, r.range(1.5, 6), Math.sin(a) * v, r.range(0.5, 1.1), r.range(1.4, 3), g * 1.1, g, g * 1.05, 0.72, 1.15, 1.4, -0.7, 0, 0, r.range(0, 6.3)); }
    for (let i = 0; i < 46; i++) { const a = r.range(0, 6.283), e = r.range(0.2, 1.4), v = r.range(7, 19); P.spawn(2, x, y + 0.5, z, Math.cos(a) * Math.cos(e) * v, Math.sin(e) * v, Math.sin(a) * Math.cos(e) * v, r.range(0.018, 0.045), r.range(0.5, 1.3), 6, 2.6, 0.6, 1, 0, 0.8, 9.8, 0.22, 1); }
  }
  private blast = 0; private blastP = new THREE.Vector3(); private blastL: THREE.PointLight | null = null;
  lightning() { this.flashT = 0; this.boltSeed = this.rng.int(1, 1e9); // helst der noen ser det
    this.camera.getWorldDirection(this.v); const a = Math.atan2(this.v.z, this.v.x) + this.rng.range(-0.75, 0.75); this.boltDir.set(Math.cos(a), 0.22, Math.sin(a)).normalize(); this.boltDist = this.rng.range(420, 900); }
  zap(from: Vec3, to: Vec3[]) {
    let z = this.zaps[0]!; for (const q of this.zaps) if (q.life < z.life) z = q; z.from.fromArray(from); z.n = Math.min(12, to.length); for (let i = 0; i < z.n; i++) z.to[i]!.fromArray(to[i]!); z.life = 0.45; const r = this.rng;
    for (let i = -1; i < z.n; i++) { const p = i < 0 ? z.from : z.to[i]!; this.parts.spawn(5, p.x, p.y + 0.1, p.z, 0, 0, 0, 0.5, 0.18, 0.55, 0.85, 1, 3, 1.4, 0, 0, 0, 1); for (let k = 0; k < 9; k++) { const a = r.range(0, 6.283); this.parts.spawn(2, p.x, p.y + 0.1, p.z, Math.cos(a) * r.range(1, 4), r.range(1, 4.4), Math.sin(a) * r.range(1, 4), 0.014, r.range(0.25, 0.6), 2, 5, 7, 1, 0, 0.6, 9.8, 0.3, 1); } }
  }
  private boltRng = new Rng(1);
  private electric(dt: number) {
    const b = this.bolts, r = this.boltRng; b.begin();
    if (this.flashT < 0.62) { // samme form hele blinket, men den slukner nedenfra
      const c = this.camera.position, d = this.boltDist, x = c.x + this.boltDir.x * d, z = c.z + this.boltDir.z * d, k = d / 600, I = Math.min(1.4, this.flash * 1.5 + 0.05) * (1 - 0.9 * this.mist); this.reseed(r, this.boltSeed); let px = x + r.range(-90, 90) * k, py = 380 * k, pz = z + r.range(-90, 90) * k; const N = 26, ex = x, ez = z;
      for (let i = 1; i <= N; i++) { const u = i / N, q = 1 - u, nx = px + (ex - px) / (N - i + 1) + r.range(-15, 15) * k, nz = pz + (ez - pz) / (N - i + 1) + r.range(-15, 15) * k, ny = 380 * k * q - 4 * u; b.seg(px, py, pz, nx, ny, nz, 5.2 * k * (0.55 + q * 0.6), I, 0);
        if (r.next() < 0.36 && i > 3 && i < N - 3) { let bx = nx, by = ny, bz = nz; const dx = r.range(-1, 1), dz = r.range(-1, 1), L = r.int(4, 9); for (let j = 0; j < L; j++) { const cx = bx + (dx * 15 + r.range(-9, 9)) * k, cy = by - r.range(6, 16) * k, cz = bz + (dz * 15 + r.range(-9, 9)) * k; b.seg(bx, by, bz, cx, cy, cz, 2.6 * k * (1 - j / L), I * 0.6, 0); bx = cx; by = cy; bz = cz; } }
        px = nx; py = ny; pz = nz; }
    }
    for (const z of this.zaps) if (z.life > 0) { z.life -= dt; this.reseed(r, Math.floor(z.life * 26) * 7919 + 13); const I = Math.min(1, z.life * 4); let p = z.from; for (let i = 0; i < z.n; i++) { const q = z.to[i]!, L = p.distanceTo(q); for (let k = 0; k < 3; k++) b.arc(r, p.x, p.y + 0.1, p.z, q.x, q.y + 0.1, q.z, 11, 0.07 + L * 0.07, k ? 0.025 : 0.06, I * (k ? 0.35 : 0.6), 1, 0.12 + L * 0.09); p = q; } }
    b.end();
    if (!this.blastL) { this.blastL = new THREE.PointLight(0xffa050, 0, 40, 1.6); this.scene.add(this.blastL); }
    let li = 0; if (this.blast > 0) { this.blast -= dt; li = Math.max(0, this.blast / 0.4) ** 1.5 * 420; this.blastL.color.setRGB(1, 0.55, 0.22); this.blastL.position.copy(this.blastP); } else for (const z of this.zaps) if (z.life > 0) { li = 26 * z.life * (0.6 + r.next()); this.blastL.color.setRGB(0.4, 0.8, 1); this.blastL.position.copy(z.from); this.blastL.position.y += 0.7; }
    this.blastL.intensity = li;
  }
  private reseed(r: Rng, s: number) { (r as unknown as { s: number }).s = s >>> 0 || 1; }

  /** Er kameraet under vann? Inne i et tørt skrog teller ikke. */
  private submerged(): boolean {
    const e = this.env; if (!e) return false; const c = this.uCam.setFromMatrixPosition(this.camera.matrixWorld), h = this.waves.height(c.x, c.z); if (c.y > h + (this.wasUnder ? 0.05 : -0.02)) return false;
    if (e.boatVisible && !e.boat.capsized) { const def = BOATS[e.boatKind]; this.v.copy(c).sub(this.boatPos).applyQuaternion(this.qInv.copy(this.boatQ).invert()); if (Math.abs(this.v.z) < def.length / 2 && Math.abs(this.v.x) < halfWidth(def, this.v.z) && this.v.y > def.bottomY && this.v.y < def.gunwaleY + 1.6) return false; }
    return true;
  }

  /** Tåka på vanlige materialer: samme farge og tetthet som havet og himmelen har der man ser. */
  private murk() {
    const m = this.mood, k = this.mist, s = this.su; this.fog.color.copy(m.c.hor); this.fog.density = Math.hypot(0.00085 * m.fog, 0.042 * k ** 0.85); if (k <= 0) return;
    this.camera.getWorldDirection(this.v); const g = Math.max(0, this.v.dot(s.uGlowDir.value)) ** 3 * 0.12; this.tmpC.copy(s.uMistC.value).multiplyScalar(0.92); this.tmpC.r += s.uMistG.value.r * g + this.flash * 0.27; this.tmpC.g += s.uMistG.value.g * g + this.flash * 0.36; this.tmpC.b += s.uMistG.value.b * g + this.flash * 0.55; this.fog.color.lerp(this.tmpC, Math.min(1, k * 4));
  }
  private cold = true; private idle = 0; private wait: [Quality, boolean][] = [];
  /** Tegner alle effektene én gang uten at de synes, så første lyn, sprut og regn ikke hakker. */
  private warm(cam: THREE.PerspectiveCamera) {
    this.cold = false;
    if (!this.wait.length) for (const q of [this.quality, 'middels', 'hoy', 'lav'] as Quality[]) for (const ice of [this.region === 2, this.region !== 2]) this.wait.push([q, ice]);
    const all = [this.parts.mesh, this.bolts.mesh, this.halo.mesh, this.rain.group, this.islands.beam], was = all.map((o) => o.visible), gs = [this.parts.mesh, this.bolts.mesh, ...(this.rain.group.children as THREE.Mesh[])].map((m) => m.geometry as THREE.InstancedBufferGeometry), n = gs.map((g) => g.instanceCount);
    for (const o of all) o.visible = true; for (const g of gs) g.instanceCount = Math.max(1, g.instanceCount); this.renderer.setScissorTest(false); this.renderer.render(this.scene, cam); this.renderer.clear(true, true, false); this.post.warm();
    all.forEach((o, i) => (o.visible = was[i]!)); gs.forEach((g, i) => (g.instanceCount = n[i]!)); this.renderer.setRenderTarget(this.post.scene);
  }
  /** Bygger havet for de andre kvalitetene og farvannene i bakgrunnen, ett om gangen. */
  private ahead(cam: THREE.PerspectiveCamera) {
    if (!this.wait.length || ++this.idle < 40) return; this.idle = 0; const m = new THREE.Mesh(this.probe, this.ocean.variant(...this.wait.shift()!)[0]!.m); this.renderer.compile(m, cam);
  }
  private probe = new THREE.BufferGeometry();

  /** Alt havet trenger før det tegnes: bølgespekteret, høydekartet, skummet og speilhimmelen. */
  private water(c: THREE.Vector3, env: EnvState) {
    const r = this.renderer, fs = this.fs, o = this.ocean.u, w = this.waves, cam = this.camera; if (this.flt) { this.spec.update(r, fs, env.t); this.heights.update(r, fs, c.x, c.z); }
    w.height(c.x, c.z); if (this.flt) this.foam.update(r, fs, this.fdt, c.x - w.dx, c.z - w.dz, this.edge, this.foamAmt, 0.5 + 0.5 * env.sea + env.storm); this.fdt = 0; o.uFoA!.value = this.foam.near; o.uFoB!.value = this.foam.far; this.sky.mirror(r, fs);
    if (this.grabbed !== this.post.scene) { this.grabbed = this.post.scene; this.grab.size(this.post.scene, this.quality !== 'lav'); const g = this.grab.rt; o.uGrab!.value = g?.texture ?? null; o.uGrabZ!.value = g?.depthTexture ?? null; if (g) o.uRes!.value.set(1 / g.width, 1 / g.height); }
    o.uGrabOn!.value = this.grab.ok && !this.under ? 1 : 0; o.uZr!.value.set(cam.near, cam.far); o.uPV!.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
  }

  render(overlay?: { scene: THREE.Scene; camera: THREE.PerspectiveCamera }) {
    const r = this.renderer, cam = this.camera, m = this.mood, o = this.ocean.u, env = this.env; if (!env) return;
    cam.updateMatrixWorld(); const cp = this.v2.setFromMatrixPosition(cam.matrixWorld);
    this.ocean.follow(cp.x, cp.z); this.islands.follow(cp, env.t, m.night);
    o.uPix!.value = 2 * Math.tan((cam.fov * Math.PI) / 360) / this.post.sceneH;
    const u = this.submerged(); if (u !== this.wasUnder) { if (!u) this.wet = 1; else this.wet = 0; this.wasUnder = u; } this.under = u ? 1 : 0;
    // Under vann: grønn tåke som blir mørkere nedover
    const depth = u ? Math.max(0, this.waves.dy - cp.y) : 0, uc = this.tmpC.copy(m.c.shal).lerp(m.c.water, 0.55).multiplyScalar((0.34 + 0.12 * m.sunI) * Math.exp(-depth * 0.09)); o.uUnderCol!.value.copy(uc); this.sky.mat.uniforms.uUnderCol!.value.copy(uc); this.sky.mat.uniforms.uUnder!.value = this.under; this.islands.mat.uniforms.uUnder!.value = this.under; this.islands.mat.uniforms.uUnderCol!.value.copy(uc);
    this.islands.mesh.visible = !u; if (u) { this.islands.beam.visible = false; this.fog.color.copy(uc).multiplyScalar(0.42); this.fog.density = 0.06; } else this.murk();
    this.parts.mat.uniforms.uKV!.value.copy(m.keyDir).transformDirection(cam.matrixWorldInverse); this.water(cp, env); o.uUnder!.value = this.under;
    const pu = this.post.comp.uniforms; pu.uUnder!.value = this.under; pu.uUCol!.value.copy(uc); pu.uTime!.value = env.t % 1000; pu.uWet!.value = this.wet; pu.uExpo!.value = m.expo * (1 + this.flash * 0.12); pu.uBloomK!.value = 0.17 + 0.09 * m.night + 0.05 * env.storm + 0.10 * this.mist; pu.uVig!.value = 0.32 * (1 + 0.6 * this.mist);
    pu.uRayC!.value.copy(m.c.sun); pu.uSat!.value = 1.1 - 0.06 * env.storm; pu.uCon!.value = 0.2 + 0.06 * m.night; pu.uLift!.value.setRGB(0.002, 0.005 + 0.004 * m.night, 0.009 + 0.012 * m.night);
    const ac = r.autoClear; r.autoClear = false; r.setRenderTarget(this.post.scene); r.setClearColor(this.bg, 1); r.clear(true, true, false);
    if (this.cold) this.warm(cam); else this.ahead(cam); r.render(this.scene, cam);
    if (overlay) { r.clearDepth(); const sm = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; r.render(overlay.scene, overlay.camera); r.shadowMap.autoUpdate = sm; }
    r.autoClear = ac; this.post.finish(cam, u ? m.keyDir : m.night > 0.55 ? m.moonDir : m.sunDir, (u ? 0.6 : m.night > 0.55 ? 0.22 : 0.5) * (1 - 0.7 * env.storm) * (1 - 0.6 * this.mist));
  }
}
const skygge = (r: Rng): [number, number, number] => { const k = r.range(0.74, 1.02); return [k * 0.97, k, k * 1.01]; }; // hvert flak får sin egen lyshet, så en haug med sprut får form
const WHITE = new THREE.Color(1, 1, 1), ONE = new THREE.Vector3(1, 1, 1);
const smoothD = (d: number) => Math.min(1, Math.max(0, (d - 12) / 50));
