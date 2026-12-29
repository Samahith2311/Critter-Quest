import * as THREE from 'three';

/** Seconds since the world started, shared by every swaying and rippling material. */
export const shaderTime = { value: 0 };

/**
 * Makes a material sway in the wind. Vertices move more the higher they sit above `pivot` (in the geometry's own units),
 * and each instance gets its own phase from where it stands, so a field of grass ripples rather than moving as one.
 */
export function sway(material: THREE.Material, strength: number, pivot = 0): THREE.Material {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = shaderTime;
    shader.vertexShader = `uniform float uTime;\n${shader.vertexShader}`.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec3 seat = instanceMatrix[3].xyz;
      #else
        vec3 seat = vec3(0.0);
      #endif
      float bend = max(0.0, position.y - ${pivot.toFixed(3)}) * ${strength.toFixed(3)};
      transformed.x += sin(uTime * 1.7 + seat.x * 0.9 + seat.z * 0.6) * bend;
      transformed.z += sin(uTime * 1.3 + seat.z * 0.8 + seat.x * 0.3) * bend * 0.6;`,
    );
  };
  material.customProgramCacheKey = () => `sway:${strength}:${pivot}`;
  return material;
}

/**
 * Smoke: each instance is a puff that rises from where it is placed, drifts downwind and swells, then shrinks away and
 * starts again. `puffs` is how many share a chimney, one after another.
 */
export function rise(material: THREE.Material, puffs: number): THREE.Material {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = shaderTime;
    shader.vertexShader = `uniform float uTime;\n${shader.vertexShader}`.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      float chimney = float(gl_InstanceID / ${puffs}) * 0.37;
      float age = fract(uTime * 0.2 + chimney + float(gl_InstanceID % ${puffs}) / ${puffs.toFixed(1)});
      transformed *= (0.45 + age) * smoothstep(0.0, 0.12, age) * (1.0 - smoothstep(0.6, 1.0, age));
      transformed += vec3(age * age * 1.1 + sin(uTime + age * 5.0) * 0.06, age * 1.9, 0.0);`,
    );
  };
  material.customProgramCacheKey = () => `rise:${puffs}`;
  return material;
}

/** Ripples water: the surface bobs in small waves and bright glints run across it. */
export function ripple(material: THREE.Material): THREE.Material {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = shaderTime;
    shader.vertexShader = `uniform float uTime;\nvarying vec2 vSpot;\n${shader.vertexShader}`.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec3 spot = (instanceMatrix * vec4(position, 1.0)).xyz;
      #else
        vec3 spot = position;
      #endif
      vSpot = spot.xz;
      transformed.y += sin(uTime * 2.0 + spot.x * 1.7 + spot.z * 1.1) * 0.025;`,
    );
    shader.fragmentShader = `uniform float uTime;\nvarying vec2 vSpot;\n${shader.fragmentShader}`.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      float wave = sin(vSpot.x * 3.1 + uTime * 1.8) * sin(vSpot.y * 2.7 - uTime * 1.3);
      diffuseColor.rgb += 0.08 * wave + 0.35 * smoothstep(0.82, 1.0, wave);`,
    );
  };
  material.customProgramCacheKey = () => 'ripple';
  return material;
}

/**
 * Life in the air over the map: soft cloud shade drifting over the ground outdoors (from the 45 degree camera the sky
 * itself is out of view) and a few motes (pollen outdoors, dust indoors) floating near the camera.
 */
export class Ambient {
  readonly group = new THREE.Group();
  private readonly clouds = new THREE.Group();
  private readonly motes: THREE.InstancedMesh;
  private readonly seeds: { x: number; z: number; y: number; phase: number; speed: number }[] = [];
  private readonly matrix = new THREE.Matrix4();
  private width = 1;

  constructor() {
    // Each patch of shade is a flat quad with a soft round edge, lying just above the ground.
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;
    const g = canvas.getContext('2d')!;
    const fall = g.createRadialGradient(32, 32, 4, 32, 32, 32);
    fall.addColorStop(0, '#fff');
    fall.addColorStop(1, '#000');
    g.fillStyle = fall;
    g.fillRect(0, 0, 64, 64);
    const shade = new THREE.MeshBasicMaterial({
      color: 0x1a2a4a, transparent: true, opacity: 0.22, depthWrite: false, alphaMap: new THREE.CanvasTexture(canvas),
    });
    const patch = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    for (let i = 0; i < 3; i++) {
      const cloud = new THREE.Mesh(patch, shade);
      cloud.scale.set(5 + i * 1.5, 1, 3.5 + i);
      cloud.userData.speed = 0.3 + i * 0.07;
      this.clouds.add(cloud);
    }

    const count = 36;
    this.motes = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.035), new THREE.MeshBasicMaterial({ color: 0xffffff }), count);
    this.motes.frustumCulled = false; // they are moved around the camera every frame
    for (let i = 0; i < count; i++) {
      this.seeds.push({ x: Math.random() * 18 - 9, z: Math.random() * 14 - 7, y: 0.3 + Math.random() * 2.2, phase: Math.random() * 6, speed: 0.2 + Math.random() * 0.3 });
    }
    this.group.add(this.clouds, this.motes);
  }

  /** Sets up for a map: its size (clouds cross it) and whether it is outdoors. */
  setup(width: number, height: number, outdoors: boolean): void {
    this.width = width;
    this.clouds.visible = outdoors;
    this.clouds.children.forEach((cloud, i) => cloud.position.set((i * width) / 3, 0.04, (0.2 + 0.3 * i) * height));
    (this.motes.material as THREE.MeshBasicMaterial).color.set(outdoors ? 0xfff6c8 : 0xffe9d6);
  }

  update(dt: number, time: number, focus: THREE.Vector3): void {
    for (const cloud of this.clouds.children) {
      cloud.position.x += dt * cloud.userData.speed;
      if (cloud.position.x > this.width + 6) cloud.position.x = -6;
    }
    this.seeds.forEach((s, i) => {
      s.x += dt * s.speed;
      // Wrap around the camera's view so there are always motes in sight.
      const x = focus.x + ((((s.x + 9) % 18) + 18) % 18) - 9;
      const z = focus.z + s.z + Math.sin(time * 0.5 + s.phase) * 0.4;
      const y = s.y + Math.sin(time * 0.9 + s.phase) * 0.25;
      const size = 0.6 + 0.4 * Math.sin(time * 2 + s.phase);
      this.matrix.makeScale(size, size, size).setPosition(x, y, z);
      this.motes.setMatrixAt(i, this.matrix);
    });
    this.motes.instanceMatrix.needsUpdate = true;
  }
}
