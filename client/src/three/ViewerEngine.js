import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CSS2DObject, CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';

// Every model is scaled so its largest side is this many units. Keeps camera
// distances, light and shadow settings the same no matter what gets uploaded,
// and means hotspot positions are stable for a given file.
const MODEL_SIZE = 2;

const HDR_FILES = {
  sunset: '/hdri/venice_sunset_1k.hdr',
  city: '/hdri/pedestrian_overpass_1k.hdr',
};

const FINISHES = {
  matte: { roughness: 0.95, metalness: 0 },
  glossy: { roughness: 0.12, metalness: 0 },
  metallic: { roughness: 0.22, metalness: 1 },
};

export default class ViewerEngine {
  constructor(container, { onPick, onHotspotToggle } = {}) {
    this.container = container;
    this.onPick = onPick;
    this.onHotspotToggle = onHotspotToggle;

    this.model = null;
    this.materials = [];
    this.hotspotObjects = new Map();
    this.envCache = new Map();
    this.state = { wireframe: false, color: null, finish: 'original', environment: 'studio' };
    this.placing = false;
    this.loadToken = 0;

    this.#initRenderer();
    this.#initScene();
    this.#initControls();
    this.#initLoaders();
    this.#bindEvents();

    this.renderer.setAnimationLoop(() => this.#tick());
  }

  #initRenderer() {
    const { clientWidth: w, clientHeight: h } = this.container;

    this.renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: false });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(w, h);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(this.renderer.domElement);

    // HTML labels for hotspots, drawn on top of the canvas
    this.labelRenderer = new CSS2DRenderer();
    this.labelRenderer.setSize(w, h);
    this.labelRenderer.domElement.className = 'label-layer';
    this.container.appendChild(this.labelRenderer.domElement);

    this.pmrem = new THREE.PMREMGenerator(this.renderer);
  }

  #initScene() {
    const { clientWidth: w, clientHeight: h } = this.container;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#e9e6e1');

    this.camera = new THREE.PerspectiveCamera(40, w / h, 0.01, 200);
    this.camera.position.set(2.8, 1.8, 3.2);

    this.ambient = new THREE.AmbientLight(0xffffff, 0.35);
    this.scene.add(this.ambient);

    this.sun = new THREE.DirectionalLight(0xffffff, 1.6);
    this.sun.position.set(3, 5, 2.5);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0005;
    this.sun.shadow.normalBias = 0.02;
    const s = this.sun.shadow.camera;
    s.left = s.bottom = -2.5;
    s.right = s.top = 2.5;
    s.near = 0.5;
    s.far = 15;
    this.scene.add(this.sun);

    // invisible floor that only shows the shadow
    this.ground = new THREE.Mesh(
      new THREE.PlaneGeometry(12, 12),
      new THREE.ShadowMaterial({ opacity: 0.18 })
    );
    this.ground.rotation.x = -Math.PI / 2;
    this.ground.receiveShadow = true;
    this.scene.add(this.ground);

    this.modelRoot = new THREE.Group();
    this.scene.add(this.modelRoot);
  }

  #initControls() {
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.screenSpacePanning = true;
    this.controls.minDistance = 0.4;
    this.controls.maxDistance = 14;
    this.controls.autoRotateSpeed = 1.2;
    this.controls.target.set(0, MODEL_SIZE * 0.35, 0);
    this.controls.update();
    this.controls.addEventListener('change', () => (this.occlusionDirty = true));
  }

  #initLoaders() {
    const draco = new DRACOLoader();
    draco.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');

    this.gltfLoader = new GLTFLoader();
    this.gltfLoader.setDRACOLoader(draco);
    this.gltfLoader.setMeshoptDecoder(MeshoptDecoder);

    this.hdrLoader = new HDRLoader();
    this.raycaster = new THREE.Raycaster();
  }

  #bindEvents() {
    this.resizeObserver = new ResizeObserver(() => this.#resize());
    this.resizeObserver.observe(this.container);

    // A click is a pointerdown + pointerup that barely moved. Anything more is
    // an orbit drag and shouldn't drop a hotspot.
    const el = this.renderer.domElement;
    let down = null;
    this.handleDown = (e) => (down = { x: e.clientX, y: e.clientY });
    this.handleUp = (e) => {
      if (!down) return;
      const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
      down = null;
      if (moved < 5 && this.placing) this.#pick(e);
    };
    el.addEventListener('pointerdown', this.handleDown);
    el.addEventListener('pointerup', this.handleUp);
  }

  #resize() {
    const { clientWidth: w, clientHeight: h } = this.container;
    if (!w || !h) return;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.labelRenderer.setSize(w, h);
  }

  #tick() {
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
    this.labelRenderer.render(this.scene, this.camera);

    const now = performance.now();
    if (this.occlusionDirty && this.hotspotObjects.size && now - (this.lastOcclusion || 0) > 150) {
      this.#updateOcclusion();
      this.lastOcclusion = now;
      this.occlusionDirty = false;
    }
  }

  /* ---------------- model ---------------- */

  async loadModel(url, onProgress) {
    const token = ++this.loadToken;

    const gltf = await this.gltfLoader.loadAsync(url, (e) => {
      if (onProgress && e.lengthComputable) onProgress(e.loaded / e.total);
    });

    // a newer load started while this one was downloading
    if (token !== this.loadToken) {
      disposeObject(gltf.scene);
      return null;
    }

    this.#clearModel();

    const object = gltf.scene;
    this.#normalize(object);

    const stats = { meshes: 0, triangles: 0, materials: new Set() };
    this.materials = [];

    object.traverse((child) => {
      if (!child.isMesh) return;
      child.castShadow = true;
      child.receiveShadow = true;
      stats.meshes += 1;

      const geo = child.geometry;
      stats.triangles += geo.index ? geo.index.count / 3 : geo.attributes.position.count / 3;

      // clone so tint/finish changes never leak into a shared material
      const cloneMat = (m) => {
        const c = m.clone();
        c.userData.original = {
          color: c.color ? c.color.clone() : null,
          roughness: c.roughness,
          metalness: c.metalness,
        };
        stats.materials.add(m.uuid);
        this.materials.push(c);
        return c;
      };
      child.material = Array.isArray(child.material) ? child.material.map(cloneMat) : cloneMat(child.material);
    });

    this.model = object;
    this.modelRoot.add(object);

    this.setWireframe(this.state.wireframe);
    this.setMaterialColor(this.state.color);
    this.setFinish(this.state.finish);
    this.resetCamera();

    return {
      meshes: stats.meshes,
      triangles: Math.round(stats.triangles),
      materials: stats.materials.size,
      animations: gltf.animations.length,
    };
  }

  #normalize(object) {
    const box = new THREE.Box3().setFromObject(object);
    const size = box.getSize(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z) || 1;
    const scale = MODEL_SIZE / maxDim;

    object.scale.multiplyScalar(scale);
    object.updateMatrixWorld(true);

    // centre on x/z and stand it on the floor
    box.setFromObject(object);
    const center = box.getCenter(new THREE.Vector3());
    object.position.x -= center.x;
    object.position.z -= center.z;
    object.position.y -= box.min.y;
    object.updateMatrixWorld(true);

    this.modelBox = new THREE.Box3().setFromObject(object);
  }

  #clearModel() {
    if (!this.model) return;
    this.modelRoot.remove(this.model);
    disposeObject(this.model);
    this.model = null;
    this.materials = [];
  }

  /* ---------------- look & feel ---------------- */

  setBackground(hex) {
    this.scene.background.set(hex);
  }

  setWireframe(on) {
    this.state.wireframe = on;
    this.materials.forEach((m) => {
      m.wireframe = on;
    });
    this.ground.visible = !on;
  }

  setMaterialColor(hex) {
    this.state.color = hex;
    this.materials.forEach((m) => {
      if (!m.color) return;
      if (hex) m.color.set(hex);
      else if (m.userData.original.color) m.color.copy(m.userData.original.color);
    });
  }

  setFinish(key) {
    this.state.finish = key;
    const preset = FINISHES[key];
    this.materials.forEach((m) => {
      if (m.roughness === undefined) return;
      const src = preset || m.userData.original;
      m.roughness = src.roughness;
      m.metalness = src.metalness;
    });
  }

  setAutoRotate(on) {
    this.controls.autoRotate = on;
  }

  async setEnvironment(key) {
    this.state.environment = key;

    if (key === 'none') {
      this.scene.environment = null;
      this.ambient.intensity = 0.9;
      return;
    }

    let texture = this.envCache.get(key);
    if (!texture) {
      if (key === 'studio') {
        texture = this.pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      } else {
        const hdr = await this.hdrLoader.loadAsync(HDR_FILES[key]);
        texture = this.pmrem.fromEquirectangular(hdr).texture;
        hdr.dispose();
      }
      this.envCache.set(key, texture);
    }

    // user may have switched again while the hdr was loading
    if (this.state.environment !== key) return;
    this.scene.environment = texture;
    this.scene.environmentIntensity = key === 'studio' ? 1 : 0.9;
    this.ambient.intensity = 0.35;
  }

  /* ---------------- camera ---------------- */

  resetCamera() {
    const box = this.modelBox;
    const height = box ? box.max.y : MODEL_SIZE * 0.7;
    const target = new THREE.Vector3(0, height / 2, 0);

    // pull back far enough for the bounding sphere to fit the vertical fov
    const radius = box ? box.getBoundingSphere(new THREE.Sphere()).radius : MODEL_SIZE * 0.6;
    const fov = THREE.MathUtils.degToRad(this.camera.fov);
    const dist = (radius / Math.sin(fov / 2)) * 1.05;

    const dir = new THREE.Vector3(0.62, 0.38, 0.85).normalize();
    this.camera.position.copy(target).addScaledVector(dir, dist);
    this.controls.target.copy(target);
    this.controls.update();
  }

  getCamera() {
    const round = (v) => ({ x: +v.x.toFixed(4), y: +v.y.toFixed(4), z: +v.z.toFixed(4) });
    return { position: round(this.camera.position), target: round(this.controls.target) };
  }

  setCamera({ position, target }) {
    this.camera.position.set(position.x, position.y, position.z);
    this.controls.target.set(target.x, target.y, target.z);
    this.controls.update();
  }

  screenshot() {
    // render right before reading so the buffer isn't cleared yet
    this.renderer.render(this.scene, this.camera);
    return this.renderer.domElement.toDataURL('image/png');
  }

  /* ---------------- hotspots ---------------- */

  setPlacing(on) {
    this.placing = on;
    this.renderer.domElement.style.cursor = on ? 'crosshair' : '';
  }

  #pick(event) {
    if (!this.model) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1
    );
    this.raycaster.setFromCamera(ndc, this.camera);
    const hit = this.raycaster.intersectObject(this.model, true)[0];
    if (!hit) return;

    // nudge it slightly off the surface along the normal so the label isn't z-fighting
    const p = hit.point.clone();
    if (hit.face) {
      const n = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
      p.addScaledVector(n, 0.01);
    }
    this.onPick?.({ x: +p.x.toFixed(4), y: +p.y.toFixed(4), z: +p.z.toFixed(4) });
  }

  setHotspots(list) {
    const ids = new Set(list.map((h) => h.id));

    for (const [id, obj] of this.hotspotObjects) {
      if (!ids.has(id)) {
        this.modelRoot.remove(obj);
        obj.element.remove();
        this.hotspotObjects.delete(id);
      }
    }

    list.forEach((h, i) => {
      let obj = this.hotspotObjects.get(h.id);
      if (!obj) {
        obj = new CSS2DObject(createHotspotElement());
        obj.element.querySelector('button').addEventListener('click', (e) => {
          e.stopPropagation();
          const open = obj.element.classList.toggle('is-open');
          this.onHotspotToggle?.(h.id, open);
        });
        this.modelRoot.add(obj);
        this.hotspotObjects.set(h.id, obj);
      }
      obj.position.set(h.position.x, h.position.y, h.position.z);
      obj.element.querySelector('button').textContent = String(i + 1);
      obj.element.querySelector('.hotspot-title').textContent = h.label;
      obj.element.querySelector('.hotspot-note').textContent = h.note || '';
    });

    this.occlusionDirty = true;
  }

  openHotspot(id) {
    for (const [hid, obj] of this.hotspotObjects) obj.element.classList.toggle('is-open', hid === id);
  }

  // Dim hotspots that are behind the model from the current camera angle
  #updateOcclusion() {
    if (!this.model) return;
    const camPos = this.camera.position;
    for (const obj of this.hotspotObjects.values()) {
      const pos = obj.getWorldPosition(new THREE.Vector3());
      const dir = pos.clone().sub(camPos);
      const dist = dir.length();
      this.raycaster.set(camPos, dir.normalize());
      this.raycaster.far = dist - 0.02;
      const blocked = this.raycaster.intersectObject(this.model, true).length > 0;
      obj.element.classList.toggle('is-hidden', blocked);
    }
    this.raycaster.far = Infinity;
  }

  /* ---------------- cleanup ---------------- */

  dispose() {
    this.renderer.setAnimationLoop(null);
    this.resizeObserver.disconnect();
    this.renderer.domElement.removeEventListener('pointerdown', this.handleDown);
    this.renderer.domElement.removeEventListener('pointerup', this.handleUp);
    this.controls.dispose();
    this.#clearModel();
    this.envCache.forEach((t) => t.dispose());
    this.pmrem.dispose();
    this.ground.geometry.dispose();
    this.ground.material.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
    this.labelRenderer.domElement.remove();
  }
}

function createHotspotElement() {
  const el = document.createElement('div');
  el.className = 'hotspot';
  el.innerHTML = `
    <button type="button" class="hotspot-dot"></button>
    <div class="hotspot-card"><strong class="hotspot-title"></strong><p class="hotspot-note"></p></div>
  `;
  return el;
}

function disposeObject(root) {
  root.traverse((child) => {
    if (!child.isMesh) return;
    child.geometry?.dispose();
    const mats = Array.isArray(child.material) ? child.material : [child.material];
    mats.forEach((m) => {
      if (!m) return;
      Object.values(m).forEach((v) => v?.isTexture && v.dispose());
      m.dispose();
    });
  });
}
