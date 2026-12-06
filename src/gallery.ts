import * as THREE from 'three';
import { SPECIES } from './logic/creature';
import { CREATURE_IDS, buildCreature, loadModelLibrary } from './three/creatures';
import type { CreatureAnim, CreatureModel } from './three/creature';
import { TYPE_COLOR } from './palette';

type View = 'front' | 'side' | 'back' | 'spin';
const ROTATION: Record<Exclude<View, 'spin'>, number> = { front: 0, side: Math.PI / 2, back: Math.PI };
const ANIMS: CreatureAnim[] = ['attack', 'hit', 'faint', 'evolve', 'emerge', 'sendout'];

/** Dev-only creature gallery: open /?gallery. All nine models turn on a stage; pick a view and play any animation. */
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
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 30 });
  scene.add(sun);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(40, 48).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x74c15a }));
  floor.receiveShadow = true;
  scene.add(floor);

  // One round pad per creature, tinted with its type colour.
  const models: CreatureModel[] = [];
  const pads: THREE.Mesh[] = [];
  CREATURE_IDS.forEach((id, i) => {
    const model = buildCreature(id);
    const column = i % 3;
    const row = Math.floor(i / 3);
    model.root.position.set((column - 1) * 3.6, 0, (row - 1) * 3.4);
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.4, 0.12, 32), new THREE.MeshLambertMaterial({ color: TYPE_COLOR[SPECIES[id].type].light }));
    pad.position.set(model.root.position.x, -0.04, model.root.position.z);
    pad.receiveShadow = true;
    scene.add(pad, model.root);
    models.push(model);
    pads.push(pad);
  });

  // ---- controls ----
  const panel = document.createElement('div');
  panel.style.cssText = 'position:fixed;left:12px;top:12px;display:grid;gap:8px;padding:12px;border-radius:12px;background:rgba(20,24,40,.82);max-width:min(420px,92vw)';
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

  let focus = -1; // -1 shows all nine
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
  hint.textContent = 'Keys: 1-9 pick a creature, 0 all, V cycles the view, Space plays attack';
  panel.append(hint);

  window.addEventListener('keydown', (e) => {
    if (/^Digit[1-9]$/.test(e.code)) focus = Number(e.code.slice(5)) - 1;
    else if (e.code === 'Digit0') focus = -1;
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
  const frame = (now: number) => {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    spin += dt * 0.7;
    models.forEach((m, i) => {
      m.root.rotation.y = view === 'spin' ? spin + i : ROTATION[view];
      m.update(dt);
    });
    label.textContent = focus < 0 ? 'All nine creatures' : `${SPECIES[CREATURE_IDS[focus]].name} (${SPECIES[CREATURE_IDS[focus]].type})`;
    // Camera: a wide shot of the nine, or close on one.
    if (focus < 0) {
      focusPoint.set(-1.8, 0.9, 0.4);
      cameraPoint.set(-1.8, 7.5, 16);
    } else {
      const p = models[focus].root.position;
      focusPoint.set(p.x - 0.7, 0.9, p.z);
      cameraPoint.set(p.x - 0.7, 2.6, p.z + 6.2);
    }
    camera.position.lerp(cameraPoint, 1 - Math.exp(-dt * 5));
    const look = new THREE.Vector3().copy(focusPoint);
    camera.lookAt(look);
    renderer.render(scene, camera);
  };
  camera.position.set(0, 7.5, 13);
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
