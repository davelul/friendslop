// Lampa på kaia. Båtene har sin egen, med glass som gløder, i boatparts.ts.
import * as THREE from 'three';
import { halo, once, sph, sstep, type V3 } from './kit';

export class Lamp {
  readonly light: THREE.PointLight; private bulb: THREE.MeshBasicMaterial; private h: THREE.Sprite; private c = new THREE.Color();
  constructor(parent: THREE.Object3D, p: V3, private col: string, private power: number, dist: number, r = 0.045, private flick = 0.12, hs = 1.2, bulbPos: V3 = p) {
    this.light = new THREE.PointLight(col, 0, dist, 1); this.light.position.set(...p); this.bulb = new THREE.MeshBasicMaterial({ color: col }); const m = new THREE.Mesh(once('pære' + r, () => sph(r, 14, 10)), this.bulb); m.position.set(...bulbPos); this.h = halo(col, hs); this.h.position.set(...bulbPos); parent.add(this.light, m, this.h);
  }
  update(night: number, t: number) { const on = sstep(0.18, 0.55, night), f = 1 - this.flick * (0.5 + 0.5 * Math.sin(t * 13) * Math.sin(t * 7.7)); this.light.intensity = this.power * on * f; this.bulb.color.copy(this.c.set(this.col)).multiplyScalar(0.55 + on * 1.1 * f); this.h.material.opacity = on * 0.42 * f; }
}
