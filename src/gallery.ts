import * as THREE from 'three';
import { SPECIES } from './logic/creature';
import { CREATURE_IDS, buildCreature, loadModelLibrary } from './three/creatures';
import type { CreatureAnim, CreatureModel } from './three/creature';
import { TYPE_COLOR } from './palette';

type View = 'front' | 'side' | 'back' | 'spin';
const ROTATION: Record<Exclude<View, 'spin'>, number> = { front: 0, side: Math.PI / 2, back: Math.PI };
const ANIMS: CreatureAnim[] = ['attack', 'hit', 'faint', 'evolve', 'emerge', 'sendout'];

/** Dev-only creature gallery: open /?gallery. Every model turns on a stage; pick a view and play any animation. */
export async function startGallery(): Promise<void> {
  document.title = 'Creature gallery';
  document.body.innerHTML = '';
  document.body.style.cssText = 'margin:0;overflow:hidden;background:#20243a;font:600 14px system-ui,sans-serif;color:#f4eed6';

  await loadModelLibrary();
  const params = new URLSearchParams(location.search);
  if (params.has('icon')) return drawIcon(params);
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.domElement.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;display:block';
  document.body.append(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x9ed8f5);
  scene.fog = new THREE.Fog(0x9ed8f5, 30, 70);
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
  scene.add(new THREE.HemisphereLight(0xdff0ff, 0x6a8a58, 1.7));
  const sun = new THREE.DirectionalLight(0xfff2d6, 2.6);
  sun.position.set(5, 10, 7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 9, bottom: -9, near: 1, far: 34 });
  scene.add(sun);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(40, 48).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x74c15a }));
  floor.receiveShadow = true;
  scene.add(floor);

  // One round pad per creature, tinted with its type colour. Pad and creature share a group, so a close shot can hide
  // the others (a creature's own `root.visible` belongs to its faint and send-out animations).
  const models: CreatureModel[] = [];
  const stands: THREE.Group[] = [];
  const columns = 7; // four rows of the 27, which is as many as fit above the panel
  const gap = 3;
  const rows = Math.ceil(CREATURE_IDS.length / columns);
  CREATURE_IDS.forEach((id, i) => {
    const model = buildCreature(id);
    const column = i % columns;
    const row = Math.floor(i / columns);
    model.root.position.set((column - (columns - 1) / 2) * gap, 0, (row - (rows - 1) / 2) * 3.6);
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.4, 0.12, 32), new THREE.MeshLambertMaterial({ color: TYPE_COLOR[SPECIES[id].type].light }));
    pad.position.set(model.root.position.x, -0.04, model.root.position.z);
    pad.receiveShadow = true;
    const stand = new THREE.Group().add(pad, model.root);
    scene.add(stand);
    models.push(model);
    stands.push(stand);
  });

  // ---- controls ----
  const panel = document.createElement('div');
  panel.style.cssText = 'position:fixed;left:12px;right:12px;bottom:12px;display:grid;gap:8px;padding:12px;border-radius:12px;background:rgba(20,24,40,.82);max-height:45vh;overflow:auto';
  document.body.append(panel);
  const label = document.createElement('div');
  panel.append(label);
  const row = (title: string) => {
    const box = document.createElement('div');
    box.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;align-items:center';
    const name = document.createElement('span');
    name.textContent = title;
    name.style.cssText = 'width:64px;opacity:.7';
    box.append(name);
    panel.append(box);
    return box;
  };
  const button = (box: HTMLElement, text: string, onClick: () => void) => {
    const b = document.createElement('button');
    b.textContent = text;
    b.style.cssText = 'font:inherit;padding:5px 11px;border:0;border-radius:8px;background:#4c6a8a;color:#f4eed6;cursor:pointer';
    b.addEventListener('click', () => {
      onClick();
      b.blur();
    });
    box.append(b);
    return b;
  };

  let focus = -1; // -1 shows them all
  let view: View = 'spin';
  let spin = 0;
  const targets = () => (focus < 0 ? models : [models[focus]]);

  const viewRow = row('View');
  for (const v of ['spin', 'front', 'side', 'back'] as View[]) button(viewRow, v, () => (view = v));
  const animRow = row('Animate');
  for (const a of ANIMS) {
    button(animRow, a, () => {
      for (const m of targets()) {
        m.reset();
        m.play(a, { direction: 1 });
      }
    });
  }
  button(animRow, 'reset', () => models.forEach((m) => m.reset()));
  const pickRow = row('Show');
  button(pickRow, 'all', () => (focus = -1));
  CREATURE_IDS.forEach((id, i) => button(pickRow, SPECIES[id].name, () => (focus = i)));
  const hint = document.createElement('div');
  hint.style.cssText = 'opacity:.6;font-size:12px';
  hint.textContent = 'Keys: Left/Right step through the creatures, 1-9 pick one of the first nine, 0 all, V cycles the view, Space plays attack';
  panel.append(hint);

  window.addEventListener('keydown', (e) => {
    if (/^Digit[1-9]$/.test(e.code)) focus = Number(e.code.slice(5)) - 1;
    else if (e.code === 'Digit0') focus = -1;
    else if (e.code === 'ArrowRight') focus = (focus + 1) % models.length;
    else if (e.code === 'ArrowLeft') focus = (Math.max(0, focus) + models.length - 1) % models.length;
    else if (e.code === 'KeyV') view = (['spin', 'front', 'side', 'back'] as View[])[(['spin', 'front', 'side', 'back'].indexOf(view) + 1) % 4];
    else if (e.code === 'Space') {
      e.preventDefault();
      for (const m of targets()) {
        m.reset();
        m.play('attack');
      }
    }
  });

  const resize = () => {
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  };
  addEventListener('resize', resize);
  resize();

  const focusPoint = new THREE.Vector3();
  const cameraPoint = new THREE.Vector3();
  let last = performance.now();
  let frames = 0;
  let counted = last;
  let fps = 0;
  const frame = (now: number) => {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    spin += dt * 0.7;
    models.forEach((m, i) => {
      m.root.rotation.y = view === 'spin' ? spin + i : ROTATION[view];
      m.update(dt);
    });
    // Camera: a wide shot of them all, or close on one. The picture slides up to clear the panel below it.
    camera.setViewOffset(innerWidth, innerHeight, 0, panel.offsetHeight / 2, innerWidth, innerHeight);
    if (focus < 0) {
      const half = (columns * gap) / 2 + 0.6;
      // + 4: the front row is nearer the camera, so it spreads wider than the middle one.
      const distance = Math.max(18, half / (Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect) + 4);
      focusPoint.set(0, 0.8, 0.4);
      cameraPoint.set(0, distance * 0.42, distance * 0.91);
    } else {
      const p = models[focus].root.position;
      focusPoint.set(p.x, 0.9, p.z);
      cameraPoint.set(p.x, 2.6, p.z + 7.4);
    }
    stands.forEach((stand, i) => (stand.visible = focus < 0 || i === focus));
    camera.position.lerp(cameraPoint, 1 - Math.exp(-dt * 5));
    camera.lookAt(focusPoint);
    renderer.render(scene, camera);

    // The cost of what is on screen, for checking performance.
    frames++;
    if (now - counted >= 500) {
      fps = Math.round((frames * 1000) / (now - counted));
      frames = 0;
      counted = now;
    }
    const shown = focus < 0 ? `All ${models.length} creatures` : `${SPECIES[CREATURE_IDS[focus]].name} (${SPECIES[CREATURE_IDS[focus]].type})`;
    const { render, memory } = renderer.info;
    label.textContent = `${shown} · ${fps} fps · ${render.calls} draw calls · ${render.triangles} triangles · ${memory.geometries} geometries`;
  };
  camera.position.set(0, 7.5, 18);
  requestAnimationFrame(frame);
  Object.assign(window, { gallery: { models, scene, camera } });
}

/**
 * Dev-only: draws one app icon from the 3D models, for scripts/render-icons.mjs to save.
 * /?gallery&icon=group&size=512 shows the three starters; icon=face is Kindlet alone, for the tiny favicon.
 * Adding &maskable keeps the creatures inside the middle 80%, the part every phone's icon mask leaves visible.
 */
function drawIcon(params: URLSearchParams): void {
  const size = Number(params.get('size') ?? 512);
  const face = params.get('icon') === 'face';
  const room = params.has('maskable') ? 1 / 0.8 : 1;

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(1);
  renderer.setSize(size, size);
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  document.body.append(renderer.domElement);

  const scene = new THREE.Scene();
  const sky = document.createElement('canvas');
  sky.width = 2;
  sky.height = 256;
  const g = sky.getContext('2d')!;
  const fill = g.createLinearGradient(0, 0, 0, 256);
  fill.addColorStop(0, '#5fb6ee');
  fill.addColorStop(1, '#e4f5ff');
  g.fillStyle = fill;
  g.fillRect(0, 0, 2, 256);
  scene.background = new THREE.CanvasTexture(sky);
  (scene.background as THREE.Texture).colorSpace = THREE.SRGBColorSpace;
  scene.add(new THREE.HemisphereLight(0xdff0ff, 0x6a8a58, 1.8));
  const sun = new THREE.DirectionalLight(0xfff2d6, 2.6);
  sun.position.set(4, 9, 8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 30 });
  scene.add(sun);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(30, 48).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x6cc653 }));
  ground.receiveShadow = true;
  scene.add(ground);

  const place = (id: string, x: number, z: number, turn: number) => {
    const model = buildCreature(id);
    model.root.position.set(x, 0, z);
    model.root.rotation.y = turn;
    model.update(0);
    scene.add(model.root);
  };
  const camera = new THREE.PerspectiveCamera(face ? 28 : 34, 1, 0.1, 100);
  if (face) {
    place('kindlet', 0, 0, 0);
    camera.position.set(0, 1.2, 2.2 * room); // the head fills the tiny favicon
    camera.lookAt(0, 0.95, 0);
  } else {
    place('brinny', -1.15, -0.5, 0.35);
    place('mossop', 1.15, -0.5, -0.35);
    place('kindlet', 0, 0.55, 0);
    camera.position.set(0, 1.5, 6.6 * room);
    camera.lookAt(0, 0.75, 0);
  }
  renderer.render(scene, camera);
  document.body.dataset.ready = 'yes';
}
