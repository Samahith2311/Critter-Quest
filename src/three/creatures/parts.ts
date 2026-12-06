import * as THREE from 'three';
import { shade } from '../../art/palette';
import { lambert } from '../people';

/** Small toolkit for building the low-poly creatures: shared geometries and materials, plus a few face helpers. */
export type V3 = readonly [number, number, number];

export const INK = 0x1b1f33;
export const WHITE = 0xfbf8ee;
export const BLUSH = 0xf6a0aa;

export interface Opts {
  name?: string;
  rot?: V3;
  quat?: THREE.Quaternion;
  scale?: V3;
  extra?: THREE.MeshLambertMaterialParameters;
  seg?: number;
}

/** A place on a round body part: the parent to add to, its ellipsoid radii, and where its centre is. */
export interface Surf { parent: THREE.Object3D; radii: V3; center?: V3 }

const Y = new THREE.Vector3(0, 1, 0);
const Z = new THREE.Vector3(0, 0, 1);

/** A rotation that turns +y toward the given direction. */
export const aim = (x: number, y: number, z: number): THREE.Quaternion =>
  new THREE.Quaternion().setFromUnitVectors(Y, new THREE.Vector3(x, y, z).normalize());

/** Material params that make a colour glow a little (flames, gems). */
export const glow = (color: number, amount = 0.45): THREE.MeshLambertMaterialParameters => ({ emissive: shade(color, -amount) });

/** Where a ray from the ellipsoid centre toward `p` meets its surface, and the outward normal there. */
export function surface(radii: V3, p: V3): { pos: THREE.Vector3; normal: THREE.Vector3 } {
  const k = Math.sqrt((p[0] / radii[0]) ** 2 + (p[1] / radii[1]) ** 2 + (p[2] / radii[2]) ** 2) || 1;
  const pos = new THREE.Vector3(p[0] / k, p[1] / k, p[2] / k);
  const normal = new THREE.Vector3(pos.x / radii[0] ** 2, pos.y / radii[1] ** 2, pos.z / radii[2] ** 2).normalize();
  return { pos, normal };
}

export class Kit {
  private readonly materials = new Map<string, THREE.MeshLambertMaterial>();
  private readonly geometries = new Map<string, THREE.BufferGeometry>();

  material(color: number, extra?: THREE.MeshLambertMaterialParameters): THREE.MeshLambertMaterial {
    const key = `${color}|${extra ? JSON.stringify(extra) : ''}`;
    let material = this.materials.get(key);
    if (!material) {
      material = lambert(color, extra);
      this.materials.set(key, material);
    }
    return material;
  }

  geometry(key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry {
    let geometry = this.geometries.get(key);
    if (!geometry) {
      geometry = make();
      this.geometries.set(key, geometry);
    }
    return geometry;
  }

  add(parent: THREE.Object3D, geometry: THREE.BufferGeometry, color: number, pos: V3, o: Opts = {}): THREE.Mesh {
    const mesh = new THREE.Mesh(geometry, this.material(color, o.extra));
    mesh.position.set(pos[0], pos[1], pos[2]);
    if (o.rot) mesh.rotation.set(o.rot[0], o.rot[1], o.rot[2]);
    if (o.quat) mesh.quaternion.copy(o.quat);
    if (o.scale) mesh.scale.set(o.scale[0], o.scale[1], o.scale[2]);
    if (o.name) mesh.name = o.name;
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  }

  group(parent: THREE.Object3D, name: string, pos: V3, rot: V3 = [0, 0, 0]): THREE.Group {
    const group = new THREE.Group();
    group.name = name;
    group.position.set(pos[0], pos[1], pos[2]);
    group.rotation.set(rot[0], rot[1], rot[2]);
    parent.add(group);
    return group;
  }

  /** An ellipsoid: a unit sphere stretched to the given radii. */
  ball(parent: THREE.Object3D, color: number, pos: V3, radii: V3 | number, o: Opts = {}): THREE.Mesh {
    const scale: V3 = typeof radii === 'number' ? [radii, radii, radii] : radii;
    const seg = o.seg ?? 10;
    const geometry = this.geometry(`s${seg}`, () => new THREE.SphereGeometry(1, seg, Math.max(4, Math.round(seg * 0.7))));
    return this.add(parent, geometry, color, pos, { ...o, scale });
  }

  /** A cone whose base sits at `pos` and whose tip points up (+y). */
  cone(parent: THREE.Object3D, color: number, pos: V3, radius: number, height: number, o: Opts = {}): THREE.Mesh {
    const seg = o.seg ?? 6;
    const geometry = this.geometry(`c${radius}|${height}|${seg}`, () => new THREE.ConeGeometry(radius, height, seg).translate(0, height / 2, 0));
    return this.add(parent, geometry, color, pos, o);
  }

  /** A teardrop (flame, leaf bud, petal): round at the base, which sits at `pos`, and pointed at the top (+y). */
  drop(parent: THREE.Object3D, color: number, pos: V3, radius: number, height: number, o: Opts = {}): THREE.Mesh {
    const seg = o.seg ?? 7;
    const geometry = this.geometry(`d${radius}|${height}|${seg}`, () => {
      const profile = [[0, 0], [0.55, 0.08], [1, 0.3], [0.9, 0.55], [0.55, 0.82], [0.2, 1.1], [0, 1.35]]
        .map(([x, y]) => new THREE.Vector2(x * radius, (y * height) / 1.35));
      return new THREE.LatheGeometry(profile, seg);
    });
    return this.add(parent, geometry, color, pos, o);
  }

  cyl(parent: THREE.Object3D, color: number, pos: V3, top: number, bottom: number, height: number, o: Opts = {}): THREE.Mesh {
    const seg = o.seg ?? 8;
    const geometry = this.geometry(`y${top}|${bottom}|${height}|${seg}`, () => new THREE.CylinderGeometry(top, bottom, height, seg));
    return this.add(parent, geometry, color, pos, o);
  }

  box(parent: THREE.Object3D, color: number, pos: V3, size: V3, o: Opts = {}): THREE.Mesh {
    const geometry = this.geometry(`b${size.join('|')}`, () => new THREE.BoxGeometry(size[0], size[1], size[2]));
    return this.add(parent, geometry, color, pos, o);
  }

  /** A ring or part of one, in the xy plane. */
  torus(parent: THREE.Object3D, color: number, pos: V3, radius: number, tube: number, arc = Math.PI * 2, o: Opts = {}): THREE.Mesh {
    const seg = o.seg ?? 12;
    const geometry = this.geometry(`t${radius}|${tube}|${arc}|${seg}`, () => new THREE.TorusGeometry(radius, tube, 5, seg, arc));
    return this.add(parent, geometry, color, pos, o);
  }

  /** A tapering round limb through the points (a cylinder per stretch, a ball at each joint). */
  limb(parent: THREE.Object3D, color: number, points: V3[], r0: number, r1: number, o: Opts = {}): THREE.Group {
    const group = new THREE.Group();
    if (o.name) group.name = o.name;
    const last = points.length - 1;
    const radius = (i: number) => r0 + (r1 - r0) * (i / last);
    points.forEach((p, i) => {
      this.ball(group, color, p, radius(i), { seg: 6, extra: o.extra });
      if (i === last) return;
      const a = new THREE.Vector3(...p);
      const b = new THREE.Vector3(...points[i + 1]);
      const dir = b.clone().sub(a);
      const geometry = this.geometry(`l${radius(i + 1).toFixed(3)}|${radius(i).toFixed(3)}`, () => new THREE.CylinderGeometry(radius(i + 1), radius(i), 1, 6, 1));
      const mesh = this.add(group, geometry, color, [0, 0, 0], { extra: o.extra });
      mesh.position.copy(a).add(b).multiplyScalar(0.5);
      mesh.scale.y = dir.length();
      mesh.quaternion.setFromUnitVectors(Y, dir.normalize());
    });
    parent.add(group);
    return group;
  }

  /** One tapering rod from a to b: a leg, a branch, a feather shaft. */
  bar(parent: THREE.Object3D, color: number, a: V3, b: V3, r0: number, r1: number, o: Opts = {}): THREE.Mesh {
    const dir = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const geometry = this.geometry(`r${r1}|${r0}`, () => new THREE.CylinderGeometry(r1, r0, 1, 6, 1));
    const mesh = this.add(parent, geometry, color, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], o);
    mesh.scale.y = dir.length();
    mesh.quaternion.setFromUnitVectors(Y, dir.normalize());
    return mesh;
  }

  // ---- faces ----

  /** A glossy eye: dark ellipsoid with two white highlights, lying on the surface at (x, y). `lid` adds a sleepy lid in that colour. */
  eye(s: Surf, x: number, y: number, r: number, lid?: number): THREE.Group {
    const c = s.center ?? [0, 0, 0];
    const { pos, normal } = surface(s.radii, [x, y, s.radii[2]]);
    const eye = new THREE.Group();
    eye.position.set(c[0] + pos.x, c[1] + pos.y, c[2] + pos.z);
    eye.quaternion.setFromUnitVectors(Z, normal);
    s.parent.add(eye);
    this.ball(eye, INK, [0, 0, 0], [r, r * 1.12, r * 0.6], { seg: 8 });
    const low = lid !== undefined;
    this.ball(eye, WHITE, [r * 0.3, low ? -r * 0.2 : r * 0.38, r * 0.5], r * 0.3, { seg: 6 });
    this.ball(eye, WHITE, [-r * 0.32, low ? -r * 0.5 : -r * 0.28, r * 0.46], r * 0.15, { seg: 5 });
    if (lid !== undefined) {
      const geometry = this.geometry('lid', () => new THREE.SphereGeometry(1, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2));
      this.add(eye, geometry, lid, [0, r * 0.02, r * 0.02], { scale: [r * 1.15, r * 1.3, r * 0.75] });
    }
    return eye;
  }

  /** A pair of eyes at +-x. */
  eyes(s: Surf, x: number, y: number, r: number, lid?: number): void {
    this.eye(s, -x, y, r, lid);
    this.eye(s, x, y, r, lid);
  }

  /** A flat ellipse lying on the surface: a blush, a patch of colour, a spot. `size` is its half-width and half-height. */
  decal(s: Surf, color: number, x: number, y: number, size: V3, z?: number): THREE.Mesh {
    const c = s.center ?? [0, 0, 0];
    const { pos, normal } = surface(s.radii, [x, y, z ?? s.radii[2]]);
    return this.ball(s.parent, color, [c[0] + pos.x, c[1] + pos.y, c[2] + pos.z], size, { quat: new THREE.Quaternion().setFromUnitVectors(Z, normal), seg: 7 });
  }

  cheeks(s: Surf, x: number, y: number, size = 0.06): void {
    this.decal(s, BLUSH, -x, y, [size, size * 0.7, size * 0.3]);
    this.decal(s, BLUSH, x, y, [size, size * 0.7, size * 0.3]);
  }

  /** A gentle smile: the lower half of a thin ring, centred on (x, y), `w` wide. */
  smile(s: Surf, x: number, y: number, w: number): THREE.Mesh {
    const c = s.center ?? [0, 0, 0];
    const { pos, normal } = surface(s.radii, [x, y, s.radii[2]]);
    const holder = new THREE.Group();
    holder.position.set(c[0] + pos.x, c[1] + pos.y, c[2] + pos.z).addScaledVector(normal, 0.01);
    holder.quaternion.setFromUnitVectors(Z, normal);
    s.parent.add(holder);
    return this.torus(holder, INK, [0, w * 0.1, 0], w / 2, Math.max(0.011, w * 0.045), Math.PI, { rot: [0, 0, Math.PI], scale: [1, 0.5, 1], seg: 8 });
  }
}
