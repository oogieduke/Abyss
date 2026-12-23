import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import {
  backgroundShader,
  fishShader,
  plantShader,
  postShader,
  rayShader,
  sandShader,
  waterSurfaceShader,
} from './shaders.js';

export const AQUARIUM_SPECIES = [
  { id: 'scalaire', name: 'Scalaire', latin: 'Pterophyllum scalare', color: '#efb65a', count: 1 },
  { id: 'chromis', name: 'Chromis azur', latin: 'Chromis viridis', color: '#55c9e8', count: 3 },
  { id: 'clown', name: 'Poisson-clown', latin: 'Amphiprion ocellaris', color: '#ff8648', count: 2 },
  { id: 'demoiselle', name: 'Demoiselle', latin: 'Chrysiptera cyanea', color: '#43d7b6', count: 2 },
  { id: 'anthias', name: 'Anthias corail', latin: 'Pseudanthias squamipinnis', color: '#ed7f9d', count: 1 },
  { id: 'gobi', name: 'Gobi citron', latin: 'Gobiodon okinawae', color: '#d9d76a', count: 1 },
];

const FISH_CONFIGS = [
  { species: 0, size: 0.82, speed: 0.17, radiusX: 4.1, radiusZ: 1.25, y: 4.5, phase: 0.4, centerX: 0.4 },
  { species: 1, size: 0.5, speed: 0.25, radiusX: 3.5, radiusZ: 1.5, y: 5.4, phase: 1.7, centerX: -0.8 },
  { species: 1, size: 0.43, speed: 0.28, radiusX: 3.1, radiusZ: 1.2, y: 5.05, phase: 2.1, centerX: -0.5 },
  { species: 1, size: 0.47, speed: 0.23, radiusX: 3.8, radiusZ: 1.65, y: 5.75, phase: 2.5, centerX: -0.9 },
  { species: 2, size: 0.58, speed: 0.2, radiusX: 4.4, radiusZ: 1.35, y: 3.25, phase: 3.4, centerX: 0.2 },
  { species: 2, size: 0.48, speed: 0.24, radiusX: 3.7, radiusZ: 1.1, y: 2.75, phase: 4.1, centerX: 0.7 },
  { species: 3, size: 0.46, speed: 0.27, radiusX: 4.6, radiusZ: 1.55, y: 4.05, phase: 5.2, centerX: 0 },
  { species: 3, size: 0.4, speed: 0.3, radiusX: 4.1, radiusZ: 1.3, y: 3.7, phase: 5.8, centerX: 0.4 },
  { species: 4, size: 0.62, speed: 0.19, radiusX: 3.9, radiusZ: 1.4, y: 4.85, phase: 2.9, centerX: 0.5 },
  { species: 5, size: 0.38, speed: 0.22, radiusX: 2.8, radiusZ: 0.85, y: 1.65, phase: 0.9, centerX: 2.2 },
];

const FISH_COLORS = [
  [0xf2b84b, 0x6f3428],
  [0x55c9e8, 0x2454a6],
  [0xff7b35, 0xffe0ae],
  [0x35d4b5, 0x176f78],
  [0xed7f9d, 0x7d315d],
  [0xe2dc6a, 0x6d7b32],
];

function seededRandom(seed = 42) {
  let value = seed;
  return () => {
    value = (value * 16807) % 2147483647;
    return (value - 1) / 2147483646;
  };
}

function lerpAngle(a, b, t) {
  const delta = Math.atan2(Math.sin(b - a), Math.cos(b - a));
  return a + delta * t;
}

function makeLeafGeometry(height, width, segments = 18) {
  const positions = [];
  const uvs = [];
  const ts = [];
  const sides = [];
  const indices = [];

  for (let i = 0; i <= segments; i += 1) {
    const t = i / segments;
    const halfWidth = Math.sin(Math.PI * t) * width * 0.5 * (0.8 + t * 0.2);
    for (let side = 0; side < 2; side += 1) {
      const signedSide = side === 0 ? -1 : 1;
      positions.push(signedSide * halfWidth, t * height, -Math.sin(t * Math.PI) * 0.035);
      uvs.push(side, t);
      ts.push(t);
      sides.push(signedSide);
    }
    if (i < segments) {
      const index = i * 2;
      indices.push(index, index + 1, index + 2, index + 1, index + 3, index + 2);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('aT', new THREE.Float32BufferAttribute(ts, 1));
  geometry.setAttribute('aSide', new THREE.Float32BufferAttribute(sides, 1));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function makeFinGeometry(vertices) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.computeVertexNormals();
  return geometry;
}

export default class AquariumScene {
  constructor(container, { onReady, onSelectFish } = {}) {
    this.container = container;
    this.onReady = onReady;
    this.onSelectFish = onSelectFish;
    this.random = seededRandom(73);
    this.time = 0;
    this.running = true;
    this.bubblesEnabled = true;
    this.current = 0.45;
    this.brightness = 1;
    this.mood = 'lagoon';
    this.fish = [];
    this.fishBodies = [];
    this.foods = [];
    this.plantMaterials = [];
    this.fishMaterials = [];
    this.rayMaterials = [];
    this.disposed = false;
    this.ready = false;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x03171c);
    this.scene.fog = new THREE.FogExp2(0x062a2d, 0.022);
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.1, 120);
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.65));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.setAttribute('aria-label', 'Aquarium tridimensionnel interactif');
    this.container.appendChild(this.renderer.domElement);
    this.clock = new THREE.Clock();
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.dummy = new THREE.Object3D();
    this.defaultTarget = new THREE.Vector3(0, 3.55, 0);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.copy(this.defaultTarget);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.045;
    this.controls.enablePan = false;
    this.controls.minDistance = 10;
    this.controls.maxDistance = 30;
    this.controls.minPolarAngle = Math.PI * 0.27;
    this.controls.maxPolarAngle = Math.PI * 0.63;
    this.controls.minAzimuthAngle = -0.58;
    this.controls.maxAzimuthAngle = 0.58;
    this.controls.rotateSpeed = 0.35;
    this.controls.zoomSpeed = 0.65;

    this.createPostProcessing();
    this.createLights();
    this.createBackground();
    this.createTank();
    this.createSand();
    this.createRocks();
    this.createPlants();
    this.createFish();
    this.createBubbles();
    this.createMarineSnow();
    this.createLightRays();

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(this.container);
    this.resize();
    this.bindEvents();
    this.animate = this.animate.bind(this);
    this.animate();
  }

  createPostProcessing() {
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.34, 0.58, 0.82);
    this.composer.addPass(this.bloomPass);
    this.postPass = new ShaderPass(postShader);
    this.postPass.uniforms.uResolution.value = new THREE.Vector2(1, 1);
    this.composer.addPass(this.postPass);
    this.composer.addPass(new OutputPass());
  }

  createLights() {
    this.ambient = new THREE.HemisphereLight(0xa7f5df, 0x061714, 1.35);
    this.scene.add(this.ambient);
    this.sun = new THREE.DirectionalLight(0xd5fff1, 2.7);
    this.sun.position.set(-3, 10, 5);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    this.sun.shadow.camera.left = -9;
    this.sun.shadow.camera.right = 9;
    this.sun.shadow.camera.top = 10;
    this.sun.shadow.camera.bottom = -3;
    this.scene.add(this.sun);
    this.cyanLight = new THREE.PointLight(0x43e8d1, 34, 24, 2);
    this.cyanLight.position.set(0, 6.5, 2.5);
    this.scene.add(this.cyanLight);
    this.blueLight = new THREE.PointLight(0x278cff, 24, 20, 2);
    this.blueLight.position.set(-5, 3.5, -0.5);
    this.scene.add(this.blueLight);
    this.coralLight = new THREE.PointLight(0xff8a68, 9, 13, 2);
    this.coralLight.position.set(5, 2.2, 2);
    this.scene.add(this.coralLight);
  }

  createBackground() {
    this.backgroundMaterial = new THREE.ShaderMaterial({
      ...backgroundShader,
      uniforms: THREE.UniformsUtils.clone(backgroundShader.uniforms),
      depthWrite: false,
    });
    const background = new THREE.Mesh(new THREE.PlaneGeometry(55, 32), this.backgroundMaterial);
    background.position.set(0, 7, -10);
    this.scene.add(background);

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(80, 80),
      new THREE.MeshStandardMaterial({ color: 0x06181a, roughness: 0.78, metalness: 0.18 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.74;
    floor.receiveShadow = true;
    this.scene.add(floor);
  }

  createTank() {
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(15, 0.58, 7),
      new THREE.MeshStandardMaterial({ color: 0x07191b, roughness: 0.26, metalness: 0.78 }),
    );
    base.position.y = -0.43;
    base.castShadow = true;
    base.receiveShadow = true;
    this.scene.add(base);

    const trimMaterial = new THREE.MeshStandardMaterial({ color: 0x17383a, roughness: 0.24, metalness: 0.86 });
    const lowerTrim = new THREE.Mesh(new THREE.BoxGeometry(14.35, 0.16, 6.35), trimMaterial);
    lowerTrim.position.y = 0.02;
    this.scene.add(lowerTrim);

    const barGeometryLong = new THREE.BoxGeometry(14.4, 0.11, 0.11);
    const barGeometrySide = new THREE.BoxGeometry(0.11, 0.11, 6.2);
    [-3.04, 3.04].forEach((z) => {
      const bar = new THREE.Mesh(barGeometryLong, trimMaterial);
      bar.position.set(0, 8.02, z);
      this.scene.add(bar);
    });
    [-7.04, 7.04].forEach((x) => {
      const bar = new THREE.Mesh(barGeometrySide, trimMaterial);
      bar.position.set(x, 8.02, 0);
      this.scene.add(bar);
      const lowerBar = bar.clone();
      lowerBar.position.y = 0.12;
      this.scene.add(lowerBar);
    });

    const glassMaterial = new THREE.MeshPhysicalMaterial({
      color: 0x5bb8b5,
      transparent: true,
      opacity: 0.055,
      roughness: 0.08,
      metalness: 0.12,
      clearcoat: 1,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const backGlass = new THREE.Mesh(new THREE.PlaneGeometry(14, 8), glassMaterial);
    backGlass.position.set(0, 4, -3.02);
    this.scene.add(backGlass);
    const frontGlass = backGlass.clone();
    frontGlass.position.z = 3.02;
    frontGlass.material = glassMaterial.clone();
    frontGlass.material.opacity = 0.025;
    frontGlass.renderOrder = 8;
    this.scene.add(frontGlass);
    [-7.02, 7.02].forEach((x) => {
      const side = new THREE.Mesh(new THREE.PlaneGeometry(6, 8), glassMaterial.clone());
      side.rotation.y = Math.PI / 2;
      side.position.set(x, 4, 0);
      this.scene.add(side);
    });

    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(14, 8, 6)),
      new THREE.LineBasicMaterial({ color: 0x8bd8ce, transparent: true, opacity: 0.2 }),
    );
    edges.position.y = 4;
    this.scene.add(edges);

    const reflectionMaterial = new THREE.MeshBasicMaterial({ color: 0xc5fff4, transparent: true, opacity: 0.12, depthWrite: false });
    const reflection = new THREE.Mesh(new THREE.PlaneGeometry(0.045, 7.5), reflectionMaterial);
    reflection.position.set(-6.72, 4.05, 3.035);
    reflection.renderOrder = 9;
    this.scene.add(reflection);
    const reflectionThin = new THREE.Mesh(new THREE.PlaneGeometry(0.012, 7.5), reflectionMaterial.clone());
    reflectionThin.material.opacity = 0.07;
    reflectionThin.position.set(-6.56, 4.05, 3.035);
    reflectionThin.renderOrder = 9;
    this.scene.add(reflectionThin);

    this.waterMaterial = new THREE.ShaderMaterial({
      ...waterSurfaceShader,
      uniforms: THREE.UniformsUtils.clone(waterSurfaceShader.uniforms),
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.waterMaterial.uniforms.uDeep.value = new THREE.Color(0x073f4a);
    this.waterMaterial.uniforms.uShallow.value = new THREE.Color(0x69d8c9);
    const water = new THREE.Mesh(new THREE.PlaneGeometry(13.85, 5.85, 72, 36), this.waterMaterial);
    water.rotation.x = -Math.PI / 2;
    water.position.y = 7.12;
    water.renderOrder = 4;
    this.scene.add(water);

    const volume = new THREE.Mesh(
      new THREE.BoxGeometry(13.9, 7.05, 5.9),
      new THREE.MeshBasicMaterial({ color: 0x0b6b68, transparent: true, opacity: 0.025, side: THREE.BackSide, depthWrite: false }),
    );
    volume.position.y = 3.53;
    volume.renderOrder = 1;
    this.scene.add(volume);
  }

  createSand() {
    const sandBase = new THREE.Mesh(
      new THREE.BoxGeometry(13.85, 0.24, 5.85),
      new THREE.MeshStandardMaterial({ color: 0x35483a, roughness: 1 }),
    );
    sandBase.position.y = -0.1;
    sandBase.receiveShadow = true;
    this.scene.add(sandBase);

    const geometry = new THREE.PlaneGeometry(13.8, 5.8, 80, 36);
    const positions = geometry.attributes.position;
    for (let i = 0; i < positions.count; i += 1) {
      const x = positions.getX(i);
      const y = positions.getY(i);
      positions.setZ(i, Math.sin(x * 0.72) * 0.045 + Math.cos(y * 1.35 + x * 0.2) * 0.035);
    }
    geometry.computeVertexNormals();
    this.sandMaterial = new THREE.ShaderMaterial({
      ...sandShader,
      uniforms: THREE.UniformsUtils.clone(sandShader.uniforms),
    });
    const sand = new THREE.Mesh(geometry, this.sandMaterial);
    sand.rotation.x = -Math.PI / 2;
    sand.position.y = 0.035;
    sand.receiveShadow = true;
    this.scene.add(sand);
  }

  createRocks() {
    const rockMaterial = new THREE.MeshStandardMaterial({ color: 0x29423c, roughness: 0.88, metalness: 0.06 });
    const rockMaterialLight = new THREE.MeshStandardMaterial({ color: 0x3d5145, roughness: 0.92, metalness: 0.03 });
    const rocks = [
      [-4.7, 0.55, -1.25, 1.25], [-3.25, 0.35, -1.8, 0.8], [-1.7, 0.42, -2.05, 0.95],
      [1.25, 0.5, -1.95, 1.1], [3.25, 0.42, -1.55, 0.95], [5.1, 0.62, -1.1, 1.35],
      [4.25, 0.28, 1.45, 0.65], [-4.25, 0.3, 1.65, 0.7], [0.2, 0.24, -1.75, 0.55],
    ];
    rocks.forEach(([x, y, z, radius], index) => {
      const geometry = new THREE.IcosahedronGeometry(radius, 2);
      const positions = geometry.attributes.position;
      for (let i = 0; i < positions.count; i += 1) {
        const px = positions.getX(i);
        const py = positions.getY(i);
        const pz = positions.getZ(i);
        const noise = 1 + Math.sin(px * 8 + index) * Math.sin(py * 7 + pz * 5) * 0.11;
        positions.setXYZ(i, px * noise, py * noise, pz * noise);
      }
      geometry.computeVertexNormals();
      const rock = new THREE.Mesh(geometry, index % 3 === 0 ? rockMaterialLight : rockMaterial);
      rock.position.set(x, y, z);
      rock.scale.set(1.15, 0.62 + this.random() * 0.25, 0.85);
      rock.rotation.set(this.random(), this.random() * Math.PI, this.random() * 0.3);
      rock.castShadow = true;
      rock.receiveShadow = true;
      this.scene.add(rock);
    });

    const pebbleGeometry = new THREE.DodecahedronGeometry(0.12, 0);
    const pebbles = new THREE.InstancedMesh(pebbleGeometry, rockMaterialLight, 54);
    for (let i = 0; i < 54; i += 1) {
      const scale = 0.35 + this.random() * 1.25;
      this.dummy.position.set((this.random() - 0.5) * 13, 0.09, (this.random() - 0.5) * 5.3);
      this.dummy.rotation.set(this.random() * 2, this.random() * 3, this.random());
      this.dummy.scale.set(scale * 1.4, scale * 0.65, scale);
      this.dummy.updateMatrix();
      pebbles.setMatrixAt(i, this.dummy.matrix);
    }
    pebbles.castShadow = true;
    pebbles.receiveShadow = true;
    this.scene.add(pebbles);
  }

  createPlants() {
    const locations = [
      [-5.9, -1.9, 4.7], [-5.25, -2.15, 3.4], [-4.25, -2.25, 4.1], [-2.7, -2.3, 3.2],
      [-0.8, -2.35, 4.4], [1.8, -2.25, 3.6], [3.7, -2.15, 4.8], [5.35, -1.95, 4.1],
      [6.05, -1.25, 3.2], [-6.05, 0.65, 2.5], [5.85, 1.25, 2.2], [-2.9, 1.85, 1.25],
      [2.65, 1.95, 1.4], [0.85, 2.15, 0.85], [-0.25, -2.15, 2.2], [4.65, -2.2, 2.8],
    ];
    const palettes = [
      [0x0b3d32, 0x3f9b62], [0x0c4a42, 0x3caa83], [0x183d2d, 0x7b9b4a],
      [0x3b2533, 0xa95663], [0x0b3c38, 0x2c8b78],
    ];

    locations.forEach(([x, z, height], plantIndex) => {
      const group = new THREE.Group();
      group.position.set(x, 0.06, z);
      const leafCount = 5 + Math.floor(this.random() * 4);
      const palette = palettes[plantIndex % palettes.length];
      for (let i = 0; i < leafCount; i += 1) {
        const leafHeight = height * (0.52 + this.random() * 0.55);
        const leafWidth = 0.2 + this.random() * 0.28;
        const material = new THREE.ShaderMaterial({
          ...plantShader,
          uniforms: THREE.UniformsUtils.clone(plantShader.uniforms),
          transparent: true,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        material.uniforms.uPhase.value = this.random() * Math.PI * 2;
        material.uniforms.uBend.value = (this.random() - 0.5) * 0.65;
        material.uniforms.uCurrent.value = this.current;
        material.uniforms.uColorA.value = new THREE.Color(palette[0]);
        material.uniforms.uColorB.value = new THREE.Color(palette[1]);
        this.plantMaterials.push(material);
        const leaf = new THREE.Mesh(makeLeafGeometry(leafHeight, leafWidth), material);
        leaf.rotation.y = (i / leafCount) * Math.PI * 2 + this.random() * 0.5;
        leaf.rotation.z = (this.random() - 0.5) * 0.65;
        leaf.rotation.x = (this.random() - 0.5) * 0.28;
        leaf.renderOrder = 2;
        group.add(leaf);
      }
      this.scene.add(group);
    });
  }

  createFish() {
    this.fishBodyGeometry = new THREE.SphereGeometry(1, 40, 26);
    this.eyeGeometry = new THREE.SphereGeometry(1, 16, 12);
    this.eyeMaterial = new THREE.MeshStandardMaterial({ color: 0xf4f1d8, roughness: 0.2 });
    this.pupilMaterial = new THREE.MeshBasicMaterial({ color: 0x020809 });
    this.glintMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff });

    FISH_CONFIGS.forEach((config, index) => {
      const species = AQUARIUM_SPECIES[config.species];
      const colors = FISH_COLORS[config.species];
      const group = new THREE.Group();
      const material = new THREE.ShaderMaterial({
        ...fishShader,
        uniforms: THREE.UniformsUtils.clone(fishShader.uniforms),
      });
      material.uniforms.uColor.value = new THREE.Color(colors[0]);
      material.uniforms.uAccent.value = new THREE.Color(colors[1]);
      this.fishMaterials.push(material);

      const body = new THREE.Mesh(this.fishBodyGeometry, material);
      body.scale.set(1.18, config.species === 0 ? 0.72 : 0.52, 0.4);
      body.castShadow = true;
      body.userData.fishIndex = index;
      group.add(body);
      this.fishBodies.push(body);

      const finMaterial = new THREE.MeshStandardMaterial({
        color: colors[0],
        emissive: colors[0],
        emissiveIntensity: 0.09,
        roughness: 0.38,
        metalness: 0.12,
        transparent: true,
        opacity: 0.82,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const tail = new THREE.Group();
      tail.position.x = -0.98;
      const tailMesh = new THREE.Mesh(makeFinGeometry([
        0, 0, 0, -0.92, 0.68, 0, -0.64, 0, 0,
        0, 0, 0, -0.64, 0, 0, -0.92, -0.68, 0,
      ]), finMaterial);
      tail.add(tailMesh);
      group.add(tail);

      const dorsalHeight = config.species === 0 ? 1.25 : 0.72;
      const dorsal = new THREE.Mesh(makeFinGeometry([
        -0.62, 0.34, 0, 0.42, 0.4, 0, -0.28, dorsalHeight, 0,
      ]), finMaterial);
      group.add(dorsal);
      const ventral = new THREE.Mesh(makeFinGeometry([
        -0.55, -0.32, 0, 0.35, -0.35, 0, -0.25, -dorsalHeight * 0.72, 0,
      ]), finMaterial);
      group.add(ventral);

      const pectoralFins = [];
      [-1, 1].forEach((side) => {
        const fin = new THREE.Mesh(makeFinGeometry([
          0.28, -0.03, side * 0.28, -0.42, -0.28, side * 0.78, -0.48, 0.08, side * 0.3,
        ]), finMaterial);
        group.add(fin);
        pectoralFins.push(fin);
      });

      [-1, 1].forEach((side) => {
        const eye = new THREE.Mesh(this.eyeGeometry, this.eyeMaterial);
        eye.position.set(0.73, 0.14, side * 0.3);
        eye.scale.setScalar(0.085);
        group.add(eye);
        const pupil = new THREE.Mesh(this.eyeGeometry, this.pupilMaterial);
        pupil.position.set(0.75, 0.14, side * 0.372);
        pupil.scale.setScalar(0.047);
        group.add(pupil);
        const glint = new THREE.Mesh(this.eyeGeometry, this.glintMaterial);
        glint.position.set(0.77, 0.17, side * 0.412);
        glint.scale.setScalar(0.012);
        group.add(glint);
      });

      if (config.species === 2) {
        const stripeMaterial = new THREE.MeshStandardMaterial({ color: 0xfff0d2, roughness: 0.5, transparent: true, opacity: 0.88 });
        [0.18, -0.48].forEach((x, stripeIndex) => {
          const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.93, 0.055, 8, 36), stripeMaterial);
          stripe.position.x = x;
          stripe.rotation.y = Math.PI / 2;
          stripe.scale.set(0.4, 0.5 - stripeIndex * 0.06, 1);
          group.add(stripe);
        });
      }

      const t = config.phase;
      group.position.set(
        config.centerX + Math.cos(t) * config.radiusX,
        config.y,
        Math.sin(t * 0.83) * config.radiusZ,
      );
      group.scale.setScalar(config.size);
      this.scene.add(group);
      this.fish.push({
        group,
        body,
        tail,
        pectoralFins,
        material,
        config,
        species,
        previousPosition: group.position.clone(),
      });
    });
  }

  createBubbles() {
    const count = 86;
    const geometry = new THREE.SphereGeometry(1, 12, 8);
    const material = new THREE.MeshPhysicalMaterial({
      color: 0xb9fff4,
      emissive: 0x2b8f88,
      emissiveIntensity: 0.18,
      transparent: true,
      opacity: 0.3,
      roughness: 0.05,
      metalness: 0.08,
      clearcoat: 1,
      depthWrite: false,
    });
    this.bubbleMesh = new THREE.InstancedMesh(geometry, material, count);
    this.bubbleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.bubbleMesh.renderOrder = 5;
    this.bubbleData = [];
    for (let i = 0; i < count; i += 1) {
      const source = i % 3 === 0 ? 4.9 : -4.85;
      this.bubbleData.push({
        x: source + (this.random() - 0.5) * 0.18,
        z: 0.65 + (this.random() - 0.5) * 0.22,
        offset: this.random() * 6.8,
        speed: 0.34 + this.random() * 0.52,
        size: 0.022 + this.random() * 0.065,
        phase: this.random() * Math.PI * 2,
      });
    }
    this.scene.add(this.bubbleMesh);

    const stoneMaterial = new THREE.MeshStandardMaterial({ color: 0x263c3a, roughness: 0.95 });
    const tubeMaterial = new THREE.MeshStandardMaterial({ color: 0x183c3d, transparent: true, opacity: 0.72, roughness: 0.35 });
    [-4.85, 4.9].forEach((x) => {
      const stone = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.23, 0.16, 16), stoneMaterial);
      stone.position.set(x, 0.15, 0.65);
      this.scene.add(stone);
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(x, 0.18, 0.65),
        new THREE.Vector3(x * 1.03, 0.12, 1.5),
        new THREE.Vector3(x * 1.08, 0.1, 2.75),
        new THREE.Vector3(x * 1.02, 1.1, -3.25),
      ]);
      const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.025, 6, false), tubeMaterial);
      this.scene.add(tube);
    });
  }

  createMarineSnow() {
    const count = 420;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      positions[i * 3] = (this.random() - 0.5) * 13.6;
      positions[i * 3 + 1] = 0.3 + this.random() * 6.6;
      positions[i * 3 + 2] = (this.random() - 0.5) * 5.6;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.snow = new THREE.Points(geometry, new THREE.PointsMaterial({
      color: 0xb5e6d5,
      size: 0.018,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }));
    this.scene.add(this.snow);
  }

  createLightRays() {
    for (let i = 0; i < 6; i += 1) {
      const material = new THREE.ShaderMaterial({
        ...rayShader,
        uniforms: THREE.UniformsUtils.clone(rayShader.uniforms),
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      });
      material.uniforms.uOpacity.value = 0.07 + this.random() * 0.07;
      this.rayMaterials.push(material);
      const ray = new THREE.Mesh(new THREE.PlaneGeometry(0.8 + this.random() * 1.25, 9), material);
      ray.position.set(-5.5 + i * 2.15, 4.25, -2.65 + this.random() * 0.35);
      ray.rotation.z = -0.2 + this.random() * 0.16;
      ray.renderOrder = 1;
      this.scene.add(ray);
    }
  }

  bindEvents() {
    this.handlePointerDown = (event) => {
      this.pointerDown = { x: event.clientX, y: event.clientY };
    };
    this.handlePointerUp = (event) => {
      if (!this.pointerDown) return;
      const distance = Math.hypot(event.clientX - this.pointerDown.x, event.clientY - this.pointerDown.y);
      this.pointerDown = null;
      if (distance > 5 || !this.onSelectFish) return;
      const rect = this.renderer.domElement.getBoundingClientRect();
      this.pointer.set(
        ((event.clientX - rect.left) / rect.width) * 2 - 1,
        -((event.clientY - rect.top) / rect.height) * 2 + 1,
      );
      this.raycaster.setFromCamera(this.pointer, this.camera);
      const hit = this.raycaster.intersectObjects(this.fishBodies, false)[0];
      if (hit) {
        const fish = this.fish[hit.object.userData.fishIndex];
        this.onSelectFish({ ...fish.species, index: hit.object.userData.fishIndex });
      }
    };
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.addEventListener('pointerup', this.handlePointerUp);
  }

  resize() {
    if (this.disposed) return;
    const width = Math.max(this.container.clientWidth, 1);
    const height = Math.max(this.container.clientHeight, 1);
    const aspect = width / height;
    this.camera.aspect = aspect;
    this.camera.fov = aspect < 0.85 ? 54 : 42;
    this.camera.updateProjectionMatrix();
    if (!this.hasSized) {
      this.camera.position.set(0, aspect < 0.85 ? 5.4 : 4.9, aspect < 0.85 ? 24 : 17.2);
      this.controls.target.copy(this.defaultTarget);
      this.controls.update();
      this.hasSized = true;
    }
    this.renderer.setSize(width, height);
    this.composer.setSize(width, height);
    const pixelRatio = this.renderer.getPixelRatio();
    this.postPass.uniforms.uResolution.value.set(width * pixelRatio, height * pixelRatio);
  }

  setRunning(value) {
    this.running = value;
    this.clock.getDelta();
  }

  setBubbles(value) {
    this.bubblesEnabled = value;
    this.bubbleMesh.visible = value;
  }

  setCurrent(value) {
    this.current = value;
    this.plantMaterials.forEach((material) => {
      material.uniforms.uCurrent.value = value;
    });
  }

  setBrightness(value) {
    this.brightness = value;
  }

  setMood(value) {
    this.mood = value;
  }

  focusFish(index) {
    const fish = this.fish[index];
    if (!fish) return;
    const offset = this.camera.position.clone().sub(this.controls.target);
    this.controls.target.copy(fish.group.position);
    this.camera.position.copy(fish.group.position).add(offset.multiplyScalar(0.88));
    this.controls.update();
  }

  feed() {
    if (!this.foodGeometry) {
      this.foodGeometry = new THREE.SphereGeometry(0.035, 7, 5);
      this.foodMaterial = new THREE.MeshStandardMaterial({
        color: 0xffc56b,
        emissive: 0xff8a2a,
        emissiveIntensity: 0.65,
        roughness: 0.55,
      });
    }
    for (let i = 0; i < 38; i += 1) {
      const food = new THREE.Mesh(this.foodGeometry, this.foodMaterial);
      food.position.set((this.random() - 0.5) * 3.4, 7.05 + this.random() * 0.35, (this.random() - 0.5) * 2.1);
      food.userData.speed = 0.2 + this.random() * 0.22;
      food.userData.phase = this.random() * Math.PI * 2;
      this.scene.add(food);
      this.foods.push(food);
    }
    while (this.foods.length > 110) {
      const food = this.foods.shift();
      this.scene.remove(food);
    }
  }

  toggleSound() {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return false;
    if (!this.audioContext) {
      this.audioContext = new AudioContext();
      const ctx = this.audioContext;
      this.masterGain = ctx.createGain();
      this.masterGain.gain.value = 0.0001;
      this.masterGain.connect(ctx.destination);
      const lowpass = ctx.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.value = 360;
      lowpass.Q.value = 0.7;
      lowpass.connect(this.masterGain);
      [55, 82.41, 110.3].forEach((frequency, index) => {
        const oscillator = ctx.createOscillator();
        const gain = ctx.createGain();
        oscillator.type = index === 1 ? 'triangle' : 'sine';
        oscillator.frequency.value = frequency;
        oscillator.detune.value = index * 4 - 3;
        gain.gain.value = 0.055 / (index + 1);
        oscillator.connect(gain);
        gain.connect(lowpass);
        oscillator.start();
      });
      const buffer = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let last = 0;
      for (let i = 0; i < data.length; i += 1) {
        last = last * 0.985 + (Math.random() * 2 - 1) * 0.015;
        data[i] = last;
      }
      const noise = ctx.createBufferSource();
      const noiseGain = ctx.createGain();
      noise.buffer = buffer;
      noise.loop = true;
      noiseGain.gain.value = 0.22;
      noise.connect(noiseGain);
      noiseGain.connect(lowpass);
      noise.start();
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.value = 0.09;
      lfoGain.gain.value = 0.018;
      lfo.connect(lfoGain);
      lfoGain.connect(this.masterGain.gain);
      lfo.start();
      this.masterGain.gain.setTargetAtTime(0.16, ctx.currentTime, 1.2);
      this.soundEnabled = true;
      return true;
    }
    if (this.audioContext.state === 'running') {
      this.audioContext.suspend();
      this.soundEnabled = false;
    } else {
      this.audioContext.resume();
      this.soundEnabled = true;
    }
    return this.soundEnabled;
  }

  updateFish(dt) {
    this.fish.forEach((fish, index) => {
      const { config } = fish;
      const t = this.time * config.speed * (0.7 + this.current * 0.65) + config.phase;
      const desired = new THREE.Vector3(
        config.centerX + Math.cos(t) * config.radiusX,
        config.y + Math.sin(t * 1.73) * 0.32,
        Math.sin(t * 0.83) * config.radiusZ,
      );

      let nearestFood = null;
      let nearestDistance = 4.2;
      this.foods.forEach((food) => {
        if (food.userData.eaten) return;
        const distance = fish.group.position.distanceTo(food.position);
        if (distance < nearestDistance) {
          nearestDistance = distance;
          nearestFood = food;
        }
      });
      if (nearestFood) {
        desired.lerp(nearestFood.position, 0.78);
        if (nearestDistance < 0.34 + config.size * 0.22) nearestFood.userData.eaten = true;
      }

      fish.previousPosition.copy(fish.group.position);
      fish.group.position.lerp(desired, Math.min(1, dt * (nearestFood ? 2.4 : 1.25)));
      const velocity = fish.group.position.clone().sub(fish.previousPosition);
      if (velocity.lengthSq() > 0.0000005) {
        const heading = Math.atan2(-velocity.z, velocity.x);
        fish.group.rotation.y = lerpAngle(fish.group.rotation.y, heading, Math.min(1, dt * 4));
      }
      fish.group.rotation.z = Math.sin(t * 1.7) * 0.055;
      fish.tail.rotation.y = Math.sin(this.time * (4.2 + config.speed * 8) + index) * (0.28 + this.current * 0.18);
      fish.pectoralFins.forEach((fin, finIndex) => {
        fin.rotation.x = Math.sin(this.time * 3.1 + index + finIndex * Math.PI) * 0.22;
      });
    });
  }

  updateFood(dt) {
    for (let i = this.foods.length - 1; i >= 0; i -= 1) {
      const food = this.foods[i];
      if (food.userData.eaten || food.position.y < 0.18) {
        this.scene.remove(food);
        this.foods.splice(i, 1);
        continue;
      }
      food.position.y -= dt * food.userData.speed;
      food.position.x += Math.sin(this.time * 1.8 + food.userData.phase) * dt * 0.075;
      food.rotation.x += dt;
      food.rotation.y += dt * 0.7;
    }
  }

  updateBubbles() {
    if (!this.bubblesEnabled) return;
    this.bubbleData.forEach((bubble, index) => {
      const life = (bubble.offset + this.time * bubble.speed) % 6.75;
      const wobble = Math.sin(this.time * 1.65 + bubble.phase + life * 0.8) * (0.025 + life * 0.018);
      this.dummy.position.set(
        bubble.x + wobble,
        0.25 + life,
        bubble.z + Math.cos(this.time * 1.25 + bubble.phase) * 0.045,
      );
      const scale = bubble.size * (0.9 + Math.sin(this.time * 2 + bubble.phase) * 0.1);
      this.dummy.scale.set(scale * 0.82, scale * 1.18, scale * 0.82);
      this.dummy.rotation.set(0, 0, wobble * 2);
      this.dummy.updateMatrix();
      this.bubbleMesh.setMatrixAt(index, this.dummy.matrix);
    });
    this.bubbleMesh.instanceMatrix.needsUpdate = true;
  }

  updateWorld(dt) {
    this.waterMaterial.uniforms.uTime.value = this.time;
    this.sandMaterial.uniforms.uTime.value = this.time;
    this.backgroundMaterial.uniforms.uTime.value = this.time;
    this.postPass.uniforms.uTime.value = this.time;
    this.plantMaterials.forEach((material) => {
      material.uniforms.uTime.value = this.time;
    });
    this.fishMaterials.forEach((material) => {
      material.uniforms.uTime.value = this.time;
    });
    this.rayMaterials.forEach((material) => {
      material.uniforms.uTime.value = this.time;
    });
    this.updateFish(dt);
    this.updateFood(dt);
    this.updateBubbles();
    this.snow.rotation.y = this.time * 0.006;
    this.snow.position.y = Math.sin(this.time * 0.12) * 0.12;
    this.updateAtmosphere(dt);
  }

  updateAtmosphere(dt) {
    const night = this.mood === 'night';
    const shaderBrightness = this.brightness * (night ? 0.58 : 1);
    this.waterMaterial.uniforms.uBrightness.value = shaderBrightness;
    this.sandMaterial.uniforms.uBrightness.value = shaderBrightness;
    this.backgroundMaterial.uniforms.uBrightness.value = shaderBrightness;
    this.plantMaterials.forEach((material) => {
      material.uniforms.uBrightness.value = shaderBrightness;
    });
    this.fishMaterials.forEach((material) => {
      material.uniforms.uBrightness.value = shaderBrightness;
    });
    this.ambient.intensity = THREE.MathUtils.lerp(this.ambient.intensity, night ? 0.48 : 1.35, dt * 1.5);
    this.sun.intensity = THREE.MathUtils.lerp(this.sun.intensity, night ? 0.38 : 2.7, dt * 1.5);
    this.cyanLight.intensity = THREE.MathUtils.lerp(this.cyanLight.intensity, night ? 13 : 34, dt * 1.5);
    this.blueLight.intensity = THREE.MathUtils.lerp(this.blueLight.intensity, night ? 42 : 24, dt * 1.5);
    this.coralLight.intensity = THREE.MathUtils.lerp(this.coralLight.intensity, night ? 4 : 9, dt * 1.5);
    this.scene.fog.color.lerp(new THREE.Color(night ? 0x031522 : 0x062a2d), dt * 1.2);
    this.renderer.toneMappingExposure = THREE.MathUtils.lerp(
      this.renderer.toneMappingExposure,
      (night ? 0.76 : 1.08) * this.brightness,
      dt * 1.5,
    );
  }

  animate() {
    if (this.disposed) return;
    const dt = Math.min(this.clock.getDelta(), 0.05);
    if (this.running) this.updateWorld(dt);
    else this.updateAtmosphere(dt);
    this.controls.update();
    this.composer.render();
    if (!this.ready) {
      this.ready = true;
      this.onReady?.();
    }
    this.frame = requestAnimationFrame(this.animate);
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frame);
    this.resizeObserver.disconnect();
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.removeEventListener('pointerup', this.handlePointerUp);
    this.controls.dispose();
    if (this.audioContext) this.audioContext.close();
    this.scene.traverse((object) => {
      if (object.geometry) object.geometry.dispose();
      if (object.material) {
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        materials.forEach((material) => material.dispose());
      }
    });
    this.composer.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
