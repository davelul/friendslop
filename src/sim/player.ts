import { halfWidth, insideHull, type BoatDef } from './boats';
import { add, clamp, damp, qheading, qinvrot, qrot, sub, type Quat, type Vec3 } from './math';
import { KAI, KAI_BOKSER } from './kai';
import type { PMode } from './types';

/** Bevegelsen til én spiller. Kjøres hos den som eier spilleren, også hos klienter, så egne steg aldri lagger. */
export interface Body { mode: PMode; p: Vec3; v: Vec3; yaw: number; pitch: number; ground: boolean; down: number; airborne: number }
export interface Ctl { x: number; z: number; jump: boolean; run: boolean; lock: boolean /*styrer eller holdes fast*/ }
export interface Place { p: Vec3; q: Quat; capsized: boolean; def: BoatDef; v?: Vec3 }
export interface MoveMods { speed: number; restless: number; heavy: boolean; carryKg: number }
export const EYE = 1.35, RADIUS = 0.2;

export const newBody = (p: Vec3): Body => ({ mode: 'dekk', p: [...p], v: [0, 0, 0], yaw: 0, pitch: 0, ground: true, down: 0, airborne: 0 });
export const toWorld = (b: Place, l: Vec3): Vec3 => add(b.p, qrot(b.q, l));
export const toLocal = (b: Place, w: Vec3): Vec3 => qinvrot(b.q, sub(w, b.p));

/** Høyden på det man står på, gitt hvor høyt føttene er. */
type Gulv = Pick<BoatDef, 'deckY' | 'boxes'>;
export const KAI_GULV: Gulv = { deckY: KAI.y, boxes: KAI_BOKSER };
export const paaKaia = (x: number, z: number, r = 0) => x > KAI.x0 - r && x < KAI.x1 + r && z > KAI.z0 - r && z < KAI.z1 + r;
export function floorAt(def: Gulv, x: number, z: number, y: number, r = 0): number {
  let f = def.deckY;
  for (const b of def.boxes) if (x > b.min[0] - r && x < b.max[0] + r && z > b.min[2] - r && z < b.max[2] + r && y >= b.max[1] - 0.3) f = Math.max(f, b.max[1]);
  return f;
}
export function pushOutBoxes(def: Gulv, p: Vec3, r: number, step = 0.3) {
  for (const b of def.boxes) {
    if (p[1] >= b.max[1] - step || p[1] + 1.2 < b.min[1]) continue;
    const x0 = b.min[0] - r, x1 = b.max[0] + r, z0 = b.min[2] - r, z1 = b.max[2] + r;
    if (p[0] <= x0 || p[0] >= x1 || p[2] <= z0 || p[2] >= z1) continue;
    const d = [p[0] - x0, x1 - p[0], p[2] - z0, z1 - p[2]], i = d.indexOf(Math.min(...d));
    if (i === 0) p[0] = x0; else if (i === 1) p[0] = x1; else if (i === 2) p[2] = z0; else p[2] = z1;
  }
}

export function stepBody(b: Body, c: Ctl, boat: Place, others: Vec3[], m: MoveMods, water: (x: number, z: number) => number, t: number, dt: number): 'overbord' | 'plask' | 'ombord' | null {
  let ev: 'overbord' | 'plask' | null = null;
  b.down = Math.max(0, b.down - dt);
  const free = b.down <= 0 && !c.lock, sy = Math.sin(b.yaw), cy = Math.cos(b.yaw);
  let ix = free ? c.x : 0, iz = free ? c.z : 0; const il = Math.hypot(ix, iz); if (il > 1) { ix /= il; iz /= il; }
  if (b.mode === 'maake') {
    const cp = Math.cos(b.pitch), sp = Math.sin(b.pitch), sf = c.run ? 13 : 8;
    const want: Vec3 = [(ix * cy + iz * sy * cp) * sf, (-iz * sp + (c.jump ? 0.7 : 0)) * sf, (-ix * sy + iz * cy * cp) * sf];
    for (let i = 0; i < 3; i++) { b.v[i] = damp(b.v[i]!, want[i]!, 3, dt); b.p[i]! += b.v[i]! * dt; }
    const dx = b.p[0] - boat.p[0], dz = b.p[2] - boat.p[2], d = Math.hypot(dx, dz);
    if (d > 130) { b.p[0] = boat.p[0] + (dx / d) * 130; b.p[2] = boat.p[2] + (dz / d) * 130; }
    b.p[1] = clamp(b.p[1], water(b.p[0], b.p[2]) + 0.4, 45);
    return null;
  }
  // Energidrikk: beina har egne planer
  if (m.restless && free && il < 0.1) { ix = Math.sin(t * 1.7) * 0.35 * m.restless; iz = Math.cos(t * 2.3 + 1) * 0.35 * m.restless; }
  const wx = ix * cy + iz * sy, wz = -ix * sy + iz * cy;

  if (b.mode === 'dekk') {
    const def = boat.def, g = qinvrot(boat.q, [0, -9.81, 0]);
    const tilt = Math.hypot(g[0], g[2]) / 9.81;
    const sp = (c.run ? 4.1 : 2.5) * m.speed / (1 + m.carryKg / 70);
    if (b.ground) {
      const grip = m.heavy ? 1 : clamp(1 - (tilt - 0.24) / 0.5, 0.12, 1), rate = (b.down > 0 ? 2.2 : 11) * grip;
      b.v[0] = damp(b.v[0], wx * sp, rate, dt); b.v[2] = damp(b.v[2], wz * sp, rate, dt);
      if (!m.heavy && (tilt > 0.24 || b.down > 0)) { b.v[0] += g[0] * dt * 0.9; b.v[2] += g[2] * dt * 0.9; }
      if (c.jump && free) { b.v[1] = 3.9; b.ground = false; }
    } else {
      b.v[0] = damp(b.v[0], wx * sp, 1.6, dt) + g[0] * dt * 0.6; b.v[2] = damp(b.v[2], wz * sp, 1.6, dt) + g[2] * dt * 0.6;
    }
    b.v[1] += Math.min(g[1], -2) * dt;
    b.p = [b.p[0] + b.v[0] * dt, b.p[1] + b.v[1] * dt, b.p[2] + b.v[2] * dt];
    for (const o of others) {
      const dx = b.p[0] - o[0], dz = b.p[2] - o[2], d = Math.hypot(dx, dz);
      if (d < 0.5 && d > 1e-3 && Math.abs(b.p[1] - o[1]) < 1) { const s = Math.min(0.5 - d, 1.2 * dt); b.p[0] += (dx / d) * s; b.p[2] += (dz / d) * s; }
    }
    pushOutBoxes(def, b.p, RADIUS);
    // Ripa holder deg inne til du hopper, blir dyttet eller båten krenger nok
    const side = Math.sign(b.p[0]) || 1, hw = halfWidth(def, b.p[2]) - RADIUS, end = def.length / 2 - 0.12;
    const steep = (g[0] / 9.81) * side > 0.62 && !m.heavy;
    if (b.p[1] < def.gunwaleY - 0.08 && !steep) {
      b.p[2] = clamp(b.p[2], -end, end);
      const h2 = Math.max(0.02, halfWidth(def, b.p[2]) - RADIUS);
      if (Math.abs(b.p[0]) > h2) { b.p[0] = side * h2; b.v[0] *= 0.2; }
    } else if (Math.abs(b.p[0]) > hw + RADIUS || Math.abs(b.p[2]) > end + 0.12) {
      const w = toWorld(boat, b.p), wv = add(qrot(boat.q, b.v), boat.v ?? [0, 0, 0]);
      b.mode = 'uti'; b.p = w; b.v = wv; b.yaw += qheading(boat.q); b.ground = false; return 'overbord';
    }
    const fl = floorAt(def, b.p[0], b.p[2], b.p[1], RADIUS * 0.6);
    if (b.p[1] <= fl) { b.p[1] = fl; b.v[1] = 0; b.ground = true; b.airborne = 0; }
    else { b.airborne += dt; if (b.p[1] > fl + 0.06) b.ground = false; else if (b.ground) b.p[1] = fl; }
    return null;
  }

  if (b.mode === 'land') { // brygga: verdenskoordinater, ingen rekkverk
    const sp = (c.run ? 4.5 : 2.7) * m.speed / (1 + m.carryKg / 70);
    if (b.ground) { const rate = b.down > 0 ? 2.2 : 12; b.v[0] = damp(b.v[0], wx * sp, rate, dt); b.v[2] = damp(b.v[2], wz * sp, rate, dt); if (c.jump && free) { b.v[1] = 4.1; b.ground = false; } }
    else { b.v[0] = damp(b.v[0], wx * sp, il > 0.1 ? 1.4 : 0.15, dt); b.v[2] = damp(b.v[2], wz * sp, il > 0.1 ? 1.4 : 0.15, dt); }
    b.v[1] -= 9.81 * dt; b.p = [b.p[0] + b.v[0] * dt, b.p[1] + b.v[1] * dt, b.p[2] + b.v[2] * dt];
    for (const o of [...others, KAI.selmer]) { const dx = b.p[0] - o[0], dz = b.p[2] - o[2], d = Math.hypot(dx, dz), r = o === KAI.selmer ? 0.62 : 0.5; if (d < r && d > 1e-3 && Math.abs(b.p[1] - o[1]) < 1) { const s = Math.min(r - d, (o === KAI.selmer ? 6 : 1.2) * dt); b.p[0] += (dx / d) * s; b.p[2] += (dz / d) * s; } }
    pushOutBoxes(KAI_GULV, b.p, RADIUS); if (b.p[0] > KAI.x1 - RADIUS && Math.abs(b.p[2]) < 12) { b.p[0] = KAI.x1 - RADIUS; b.v[0] = Math.min(0, b.v[0]); }
    const over = paaKaia(b.p[0], b.p[2], 0.06);
    if (over && b.p[1] > KAI.y - 0.35) {
      const fl = floorAt(KAI_GULV, b.p[0], b.p[2], b.p[1], RADIUS * 0.6);
      if (b.p[1] <= fl) { b.p[1] = fl; b.v[1] = 0; b.ground = true; b.airborne = 0; } else { b.airborne += dt; if (b.p[1] > fl + 0.06) b.ground = false; else if (b.ground) b.p[1] = fl; }
      return null;
    }
    b.ground = false; b.airborne += dt; if (over) b.p[0] = KAI.x0 - 0.1; // under planken: ut igjen
    const l = toLocal(boat, b.p);
    if (!boat.capsized && b.v[1] < 0 && insideHull(boat.def, l[0], l[2], -0.12) && l[1] < boat.def.gunwaleY + 0.12) { // landet i båten
      const lv = qinvrot(boat.q, b.v); b.mode = 'dekk'; b.p = [clamp(l[0], -halfWidth(boat.def, l[2]) + RADIUS, halfWidth(boat.def, l[2]) - RADIUS), Math.max(l[1], boat.def.deckY + 0.05), l[2]]; b.v = [lv[0] * 0.35, 0, lv[2] * 0.35]; b.yaw -= qheading(boat.q); b.airborne = 0; return 'ombord';
    }
    if (b.p[1] < water(b.p[0], b.p[2]) - 0.1) { b.mode = 'uti'; return 'overbord'; }
    return null;
  }

  // Uti
  const wy = water(b.p[0], b.p[2]), float = wy - (m.heavy ? 1.75 : 1.0);
  if (b.p[1] > float + 0.25) { b.v[1] -= 9.81 * dt; b.airborne += dt; }
  else {
    if (b.airborne > 0.12) { ev = 'plask'; b.v[0] *= 0.3; b.v[2] *= 0.3; } b.airborne = 0;
    b.v[1] = damp(b.v[1], clamp((float - b.p[1]) * 5, -4, 4), 6, dt);
    const s = (c.run ? 2.3 : 1.8) * (m.heavy ? 0.6 : 1);
    b.v[0] = damp(b.v[0], wx * s, 2.5, dt); b.v[2] = damp(b.v[2], wz * s, 2.5, dt);
  }
  b.p = [b.p[0] + b.v[0] * dt, b.p[1] + b.v[1] * dt, b.p[2] + b.v[2] * dt];
  if (paaKaia(b.p[0], b.p[2], 0.2) && b.p[0] < KAI.x0 + 1.5 && b.p[1] < KAI.y - 0.4) { b.p[0] = KAI.x0 - 0.2; b.v[0] = Math.min(0, b.v[0]); }
  // Skroget er hardt utenfra
  const l = toLocal(boat, b.p);
  if (insideHull(boat.def, l[0], l[2], -0.25) && l[1] < boat.def.gunwaleY) {
    const side = Math.sign(l[0]) || 1, hw = halfWidth(boat.def, l[2]) + 0.25, toSide = hw - Math.abs(l[0]), toEnd = boat.def.length / 2 + 0.25 - Math.abs(l[2]);
    if (toSide < toEnd) l[0] = side * hw; else l[2] = Math.sign(l[2]) * (boat.def.length / 2 + 0.25);
    const w = toWorld(boat, l); b.p[0] = damp(b.p[0], w[0], 14, dt); b.p[2] = damp(b.p[2], w[2], 14, dt);
  }
  return ev;
}
/** Nærmeste sted på dekk når noen klatrer om bord. */
export function boardingPoint(def: BoatDef, l: Vec3): Vec3 {
  const z = clamp(l[2], -def.length * 0.36, def.length * 0.4), h = Math.max(0.05, halfWidth(def, z) * 0.12);
  const p: Vec3 = [clamp(l[0], -h, h), def.deckY + 0.02, z]; pushOutBoxes(def, p, RADIUS, 0); p[0] = clamp(p[0], -h - 0.15, h + 0.15); return p;
}
