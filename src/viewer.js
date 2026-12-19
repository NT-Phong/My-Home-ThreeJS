import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { validateHouse, roomAt, measurement, dimensions, evidence, kinds, renovationParts, rotateBoundsY } from './domain/house.js';
import { createModel } from './engine/model.js';
import { canStand, moveOnFloor, obstaclesFor } from './engine/navigation.js';
import { drawFloor, downloadFile } from './engine/drawings.js';
import { wireWorkspace } from './workspace.js';
import { createWorkspaceLayout } from './workspace-layout.js';

const houseUrl = new URL(location.search === '?sample' ? '../data/sample.json' : '../data/house.json', import.meta.url);
const photoUrl = (name) => new URL('./assets/home/' + name, import.meta.url);
const sectionHeight = 1.48;

const byId = (id) => document.getElementById(id);
const status = byId('stage-status');
const house = await fetch(houseUrl).then(r => {
  if (!r.ok) throw new Error('Không đọc được dữ liệu dự án.');
  return r.json();
}).then(validateHouse).catch(error => { status.textContent = error.message; throw error; });
const [length, width] = house.storeys[0].footprint;
const level = house.storeys[0].level;
const format = (value) => value.toLocaleString('vi-VN', { maximumFractionDigits: 3 });
byId('footprint').textContent = format(length) + ' × ' + format(width) + ' m';
byId('storey-title').textContent = house.storeys[0].name;
if (house.sample) {
  byId('project-state').lastChild.textContent = ' DỮ LIỆU MINH HỌA';
  byId('open-sources').hidden = true;
  byId('open-zone-photo').hidden = true;
}
const areas = [house.overview, ...house.rooms];

const viewport = byId('viewport');
const sourceDialog = byId('sources');
const layers = {
  walls: byId('layer-walls'),
  ceiling: byId('layer-ceiling'),
  stair: byId('layer-stair'),
  labels: byId('layer-labels'),
};
let activeArea = areas[0];
let mode = 'orbit';
let closeUp = false;
let workspace = 'explore';
const layout = createWorkspaceLayout();

const zoneButtons = new Map();
const photoButtons = new Map();
const pins = new Map();
const mapButtons = new Map();
for (const area of areas) {
  const zone = document.createElement('button');
  zone.type = 'button';
  zone.className = 'zone';
  const number = document.createElement('span');
  number.className = 'number';
  number.setAttribute('aria-hidden', 'true');
  number.textContent = area.number;
  const name = document.createElement('span');
  name.textContent = area.name;
  const arrow = document.createElement('span');
  arrow.className = 'arrow';
  arrow.setAttribute('aria-hidden', 'true');
  arrow.textContent = '›';
  zone.append(number, name, arrow);
  byId('zone-list').append(zone);
  zoneButtons.set(area.id, zone);

  const photo = document.createElement('button');
  photo.type = 'button';
  photo.textContent = area.id === 'overview' ? 'Bản vẽ tay' : area.name;
  photo.addEventListener('click', () => selectPhoto(area));
  byId('source-tabs').append(photo);
  photoButtons.set(area.id, photo);

  if (area.pin) {
    const element = document.createElement('div');
    element.className = 'scene-label';
    element.textContent = area.number;
    byId('scene-labels').append(element);
    pins.set(area.id, { element, position: new THREE.Vector3(...area.pin) });
  }
}

function searchable(value) {
  return value.toLocaleLowerCase('vi').normalize('NFD').replace(/\p{Diacritic}/gu, '').replaceAll('đ', 'd');
}

const spaceSearch = byId('space-search');
function filterSpaces() {
  const words = searchable(spaceSearch.value).trim().split(/\s+/).filter(Boolean);
  let roomCount = 0;
  let anyMatch = false;
  for (const area of areas) {
    const name = searchable(area.name);
    const matches = words.every(word => name.includes(word));
    zoneButtons.get(area.id).hidden = !matches;
    if (matches) {
      anyMatch = true;
      if (area.id !== 'overview') roomCount++;
    }
  }
  byId('space-count').textContent = words.length
    ? format(roomCount) + ' / ' + format(house.rooms.length) + ' khu vực'
    : house.storeys[0].name + ' · ' + format(house.rooms.length) + ' khu vực';
  byId('space-empty').hidden = anyMatch;
}
spaceSearch.addEventListener('input', filterSpaces);
spaceSearch.addEventListener('keydown', event => {
  if (event.key !== 'Enter') return;
  const firstMatch = [...zoneButtons.values()].find(button => !button.hidden);
  if (firstMatch) firstMatch.click();
});
filterSpaces();

function selectPhoto(area) {
  const image = byId('source-image');
  const isPlan = area.id === 'overview';
  image.src = photoUrl(area.photo);
  image.alt = isPlan ? 'Bản vẽ tay nhà và phương án lên tầng' : 'Ảnh hiện trạng ' + area.name.toLowerCase();
  image.classList.toggle('plan-photo', isPlan);
  byId('source-caption').textContent = area.caption;
  for (const [id, button] of photoButtons) button.setAttribute('aria-pressed', String(id === area.id));
}

function openSources(area) {
  selectPhoto(area);
  sourceDialog.showModal();
}

byId('open-sources').addEventListener('click', () => openSources(areas[0]));
byId('open-zone-photo').addEventListener('click', () => openSources(activeArea));

function updateInterface() {
  for (const [id, button] of zoneButtons) button.setAttribute('aria-current', String(id === activeArea.id));
  for (const [id, button] of mapButtons) button.setAttribute('aria-pressed', String(id === activeArea.id));
  byId('mode-3d').setAttribute('aria-pressed', String(mode === 'orbit'));
  byId('mode-plan').setAttribute('aria-pressed', String(mode === 'plan'));
  const viewName = activeArea.id === 'overview' ? 'Toàn cảnh tầng trệt' : activeArea.name;
  byId('view-caption').textContent = viewName;
  byId('inspector-context').textContent = viewName;
  byId('estimate-note').textContent = activeArea.note;
  const detailButton = byId('detail-view');
  detailButton.hidden = !activeArea.detail || mode !== 'orbit';
  detailButton.setAttribute('aria-pressed', String(closeUp));
  detailButton.textContent = closeUp ? 'Về góc nhìn khu vực' : activeArea.detail?.label ?? '';
  byId('control-hint').textContent = mode === 'plan'
    ? 'Kéo để dịch · Cuộn để thu phóng'
    : 'Kéo để xoay · Cuộn để thu phóng';
  layers.ceiling.disabled = mode === 'plan';
}

function surfaceTexture(kind) {
  // Generated detail maps tile in real-world metres. Photos remain source references.
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const context = canvas.getContext('2d');
  const pixels = context.createImageData(size, size);
  let seed = 71;
  const tau = Math.PI * 2;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      const u = x / size;
      const v = y / size;
      const grain = Math.sin(tau * (18 * u + .42 * Math.sin(tau * v) + .16 * Math.cos(tau * (3 * u - v))));
      const wave = Math.sin(tau * (u + 2 * v + .36 * Math.sin(tau * (u - v))));
      const noise = (seed / 4294967296 - .5);
      const vein = Math.sin(tau * (u - 2 * v + .18 * wave + .09 * Math.sin(tau * (3 * u + v))));
      const value = kind === 'wood'
        ? 222 + 13 * grain + 9 * Math.sin(tau * (31 * u + .23 * wave)) + 15 * noise
        : 244 + 3 * wave - 12 * Math.pow(Math.max(0, vein), 12) + 8 * noise;
      const offset = (y * size + x) * 4;
      pixels.data.set([value, value, value, 255], offset);
    }
  }
  context.putImageData(pixels, 0, 0);
  if (kind === 'wall tile') {
    context.strokeStyle = '#b4b5b0';
    context.globalAlpha = .65;
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(0, 1);
    context.lineTo(size, 1);
    context.moveTo(0, size / 2);
    context.lineTo(size, size / 2);
    context.moveTo(1, 0);
    context.lineTo(1, size / 2);
    context.moveTo(size / 2, size / 2);
    context.lineTo(size / 2, size);
    context.stroke();
  }
  if (kind === 'trim') {
    context.fillStyle = '#eeeeea';
    context.fillRect(0, 0, size, size);
    context.fillStyle = '#929996';
    context.fillRect(0, size * .32, size, size * .36);
    context.translate(size / 2, size / 2);
    context.scale(1, 2.5);
    context.rotate(Math.PI / 4);
    context.fillStyle = '#dbded8';
    context.fillRect(-32, -32, 64, 64);
    context.strokeStyle = '#6a7679';
    context.lineWidth = 5;
    context.strokeRect(-26, -26, 52, 52);
    context.fillStyle = '#758d99';
    context.fillRect(-9, -9, 18, 18);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

function landscapeTexture() {
  // A generic landscape stands in for the small framed paintings visible in the photos.
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 176;
  const context = canvas.getContext('2d');
  const sky = context.createLinearGradient(0, 0, 0, 135);
  sky.addColorStop(0, '#abbab1');
  sky.addColorStop(1, '#ece1c3');
  context.fillStyle = sky;
  context.fillRect(0, 0, 128, 176);
  for (const [color, points] of [
    ['#bcbfad', [[0, 93], [28, 48], [42, 66], [69, 52], [94, 78], [128, 60]]],
    ['#879b8b', [[0, 95], [20, 87], [41, 101], [61, 72], [83, 92], [108, 75], [128, 99]]],
    ['#b2b5a0', [[0, 118], [22, 109], [70, 112], [106, 102], [128, 113]]],
    ['#526a53', [[0, 151], [17, 128], [41, 129], [64, 153], [106, 139], [128, 148]]],
  ]) {
    context.fillStyle = color;
    context.beginPath();
    context.moveTo(...points[0]);
    for (const point of points.slice(1)) context.lineTo(...point);
    context.lineTo(128, 176);
    context.lineTo(0, 176);
    context.closePath();
    context.fill();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function batchModel(root) {
  const wood = surfaceTexture('wood');
  const stone = surfaceTexture('stone');
  const wallTile = surfaceTexture('wall tile');
  const trim = surfaceTexture('trim');
  const landscape = landscapeTexture();
  const batches = new Map();
  const planCuts = new Map();
  const cutMaterial = new THREE.MeshBasicMaterial({ color: '#777c6d' });
  const structuralGroups = new Set(['Front wall', 'Left wall', 'Right wall', 'Rear wall',
    'Stair facade', 'Bedroom', 'Kitchen', 'Hall opening']);
  root.updateMatrixWorld(true);
  for (const sourceGroup of root.children[0].children) {
    const group = new THREE.Group();
    group.name = sourceGroup.userData.name ?? sourceGroup.name;
    const meshBatches = new Map();
    const cuts = [];
    sourceGroup.traverse((object) => {
      if (!object.isMesh) return;
      const material = object.material;
      const geometry = object.geometry.clone().applyMatrix4(object.matrixWorld);
      if (structuralGroups.has(group.name)) {
        geometry.computeBoundingBox();
        const { min, max } = geometry.boundingBox;
        if (min.y < sectionHeight && max.y > sectionHeight) {
          const cap = new THREE.PlaneGeometry(max.x - min.x, max.z - min.z)
            .rotateX(-Math.PI / 2)
            .translate((min.x + max.x) / 2, sectionHeight - .001, (min.z + max.z) / 2);
          cuts.push(cap);
        }
      }
      const position = geometry.attributes.position;
      const normal = geometry.attributes.normal;
      const uv = new Float32Array(position.count * 2);
      const timber = /wood|timber/i.test(material.name);
      const tile = /tile|marble/i.test(material.name);
      const grouted = /^(Slate tile|Kitchen tile)$/.test(material.name);
      const border = material.name === 'Tile trim';
      if (material.name === 'Artwork') {
        geometry.computeBoundingBox();
        const { min, max } = geometry.boundingBox;
        material.map = landscape;
        for (let i = 0; i < position.count; i++) {
          uv[2 * i] = (position.getX(i) - min.x) / (max.x - min.x);
          uv[2 * i + 1] = (position.getY(i) - min.y) / (max.y - min.y);
        }
      }
      if (timber || tile) {
        material.map = timber ? wood : border ? trim : grouted ? wallTile : stone;
        for (let i = 0; i < position.count; i++) {
          const horizontal = Math.abs(normal.getY(i)) > .9;
          const xFace = Math.abs(normal.getX(i)) > .9;
          const uScale = timber ? 2.6 : grouted ? 1.66 : 1.8;
          const vScale = timber ? .65 : 1.8;
          const v = horizontal ? position.getZ(i) : position.getY(i);
          uv[2 * i] = (xFace ? position.getZ(i) : position.getX(i)) * uScale;
          uv[2 * i + 1] = border ? (v < 1.10 ? v - 1.04 : v - 1.14) / .055 : v * vScale;
        }
      }
      geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      const part = object.userData.component;
      const service = ['electrical','plumbing','lighting'].includes(part.kind) ? part.kind : '';
      const key = JSON.stringify([material.name, part.assembly, service]);
      if (!meshBatches.has(key)) meshBatches.set(key, { material, geometries: [], ranges: [], count: 0, assembly: part.assembly, service });
      const batch = meshBatches.get(key);
      batch.geometries.push(geometry);
      batch.count += (geometry.index?.count ?? position.count) / 3;
      batch.ranges.push({ end: batch.count, part });
    });
    for (const { material, geometries, ranges, assembly, service } of meshBatches.values()) {
      const mesh = new THREE.Mesh(mergeGeometries(geometries), material);
      mesh.userData = { ranges, assembly, service, material };
      mesh.castShadow = !material.transparent && group.name !== 'Floor' && group.name !== 'Ceiling';
      mesh.receiveShadow = true;
      group.add(mesh);
      for (const geometry of geometries) geometry.dispose();
    }
    batches.set(group.name, group);
    if (cuts.length) {
      planCuts.set(group.name, new THREE.Mesh(mergeGeometries(cuts), cutMaterial));
      for (const cut of cuts) cut.dispose();
    }
  }
  const sourceGeometries = new Set();
  root.traverse((object) => {
    if (object.isMesh) sourceGeometries.add(object.geometry);
  });
  for (const geometry of sourceGeometries) geometry.dispose();
  return { batches, planCuts };
}

async function initializeViewer() {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.22;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  viewport.append(renderer.domElement);
  renderer.domElement.setAttribute('aria-label', 'Mô hình 3D tầng trệt');

  const scene = new THREE.Scene();
  const environment = new RoomEnvironment();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(environment, .06).texture;
  scene.environmentIntensity = .34;
  environment.dispose();
  pmrem.dispose();
  const orbitCamera = new THREE.PerspectiveCamera(47, 1, .025, 110);
  const planCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 70);
  planCamera.up.set(0, 0, -1);
  const orbit = new OrbitControls(orbitCamera, renderer.domElement);
  orbit.enableDamping = true;
  orbit.dampingFactor = .10;
  orbit.maxDistance = 43;
  orbit.maxPolarAngle = Math.PI * .51;
  const plan = new OrbitControls(planCamera, renderer.domElement);
  plan.enableRotate = false;
  plan.mouseButtons.LEFT = THREE.MOUSE.PAN;
  plan.touches.ONE = THREE.TOUCH.PAN;
  plan.minZoom = .65;
  plan.maxZoom = 4;
  plan.enabled = false;

  const sun = new THREE.DirectionalLight('#fff1db', 2.0);
  sun.position.set(1, 12, 8);
  sun.target.position.set(length/2, level, width/2);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 9, bottom: -9, near: .4, far: 30 });
  sun.shadow.mapSize.set(1536, 1536);
  sun.shadow.normalBias = .035;
  sun.shadow.bias = -.00015;
  scene.add(sun, sun.target, new THREE.HemisphereLight('#f9f5eb', '#a0a494', 1.8));
  const roomLights = [
    [2.8, 2.62, 4.1, 16], [5.8, 2.62, 2.8, 9], [8.05, 2.51, 4.78, 13],
    [8.7, 2.52, 1.92, 8], [12.85, 2.61, 1.12, 18],
  ].map(([x, y, z, power]) => {
    const light = new THREE.PointLight('#fff4df', power, 6, 2);
    light.position.set(x, y, z);
    scene.add(light);
    return light;
  });
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(38, 38), new THREE.ShadowMaterial({ opacity: .19 }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(length/2, level-.201, width/2);
  shadow.receiveShadow = true;
  scene.add(shadow);

  const { batches: chunks, planCuts } = batchModel(createModel(house));
  const wire = new THREE.MeshBasicMaterial({color:'#4c6857',wireframe:true,transparent:true,opacity:.38});
  const xray = new THREE.MeshBasicMaterial({color:'#7e9b92',transparent:true,opacity:.15,depthWrite:false});
  const services = new Map(Object.entries({plumbing:'#2c93aa',electrical:'#c68e30',lighting:'#dc7546'})
    .map(([system,color])=>[system,new THREE.MeshBasicMaterial({color})]));
  for (const group of chunks.values()) scene.add(group);
  for (const cut of planCuts.values()) scene.add(cut);
  const planClipping = [new THREE.Plane(new THREE.Vector3(0, -1, 0), sectionHeight)];
  const projected = new THREE.Vector3();
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let pointerStart;
  let aspect = 1;
  let fitOverview = true;
  let needsRender = true;
  let frameId = 0;
  let effectiveParts = house.components;
  let selected;
  let tool = 'select';
  let measurePoints = [];
  let walking = null;
  let yaw = -Math.PI/2;
  let pitch = 0;
  let feet = [length*.14, width*.55];
  let colliders = [];
  let lastFrame = 0;
  const doorStates = house.openings.filter(o=>o.swing).map(opening=>({opening, angle:0, closed:false, motion:null}));
  const keys = new Set();
  const walkCamera = new THREE.PerspectiveCamera(66,1,.04,100);
  const avatar = new THREE.Group();
  const avatarMaterial = new THREE.MeshStandardMaterial({color:'#4e7160',roughness:.8});
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(.18,.58,4,10), avatarMaterial);
  body.position.y = .93;
  const head = new THREE.Mesh(new THREE.SphereGeometry(.115,12,10), new THREE.MeshStandardMaterial({color:'#c79873'}));
  head.position.y = 1.52;
  const legs = [-1,1].map(side=>{
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(.071,.41,4,8),avatarMaterial);
    leg.position.set(.091*side,.34,0);
    return leg;
  });
  avatar.add(body,head,...legs);
  avatar.visible = false;
  scene.add(avatar);
  const outline = new THREE.Box3Helper(new THREE.Box3(), '#bd642d');
  outline.visible = false;
  scene.add(outline);
  const line = new THREE.Line(new THREE.BufferGeometry(),new THREE.LineBasicMaterial({color:'#bd642d',depthTest:false}));
  line.visible = false;
  line.renderOrder = 10;
  scene.add(line);
  const minimapMarker = document.createElement('span');
  minimapMarker.className = 'map-marker';

  function invalidate() {
    needsRender = true;
    if (!frameId && !document.hidden) frameId = requestAnimationFrame(renderFrame);
  }
  orbit.addEventListener('change', invalidate);
  orbit.addEventListener('start', () => { fitOverview = false; });
  plan.addEventListener('change', invalidate);

  function showLayers() {
    const inPlan = mode === 'plan';
    const inside = (walking || activeArea.id !== 'overview') && !inPlan;
    const axis = workspace === 'inspect' ? byId('section-axis').value : '';
    for (const [name, group] of chunks) {
      if (name === 'Ceiling') group.visible = !inPlan && layers.ceiling.checked;
      if (name === 'Right wall' || name === 'Front wall') group.visible = layers.walls.checked;
      if (name === 'Stair facade') group.visible = layers.stair.checked;
      const cut = planCuts.get(name);
      if (cut) cut.visible = inPlan && group.visible;
    }
    if (inPlan) renderer.clippingPlanes = planClipping;
    else if (axis) {
      const vector = new THREE.Vector3();
      vector[axis] = -1;
      const range = axis === 'x' ? length : axis === 'y' ? house.storeys[0].height : width;
      renderer.clippingPlanes = [new THREE.Plane(vector, (axis === 'y' ? level : 0) + range * Number(byId('section-position').value)/100)];
    } else renderer.clippingPlanes = [];
    const shadows = !inPlan && byId('quality').value!=='low' && byId('display-style').value==='solid';
    sun.castShadow = shadows;
    shadow.visible = shadows;
    const night = workspace === 'simulate' && byId('light-preset').value === 'night';
    for (const light of roomLights) light.visible = Boolean(inside || night);
    sun.intensity = night ? .08 : inside ? .8 : 2.0;
    scene.environmentIntensity = night ? .16 : .34;
    byId('scene-labels').hidden = !layers.labels.checked || inside;
    // Only update the static shadow map when the visible geometry changes.
    sun.shadow.needsUpdate = true;
    invalidate();
  }

  function fitPlan() {
    const halfHeight = Math.max(width*.67, length*.574 / aspect);
    planCamera.left = -halfHeight * aspect;
    planCamera.right = halfHeight * aspect;
    planCamera.top = halfHeight;
    planCamera.bottom = -halfHeight;
    planCamera.updateProjectionMatrix();
  }

  function positionCamera() {
    if (walking) { spawn(activeArea); return; }
    if (mode === 'plan') {
      orbit.enabled = false;
      plan.enabled = true;
      planCamera.position.set(length/2, level+24, width/2);
      plan.target.set(length/2, level, width/2);
      planCamera.zoom = 1;
      fitPlan();
      plan.update();
      return;
    }
    plan.enabled = false;
    orbit.enabled = true;
    const cameraView = closeUp ? activeArea.detail : activeArea;
    orbitCamera.fov = cameraView.fov ?? 47;
    orbitCamera.updateProjectionMatrix();
    orbit.enableDamping = false;
    orbit.update();
    if (cameraView.eye) {
      orbitCamera.position.set(...cameraView.eye);
      orbit.target.set(...cameraView.look);
    } else {
      const portrait = aspect < .82;
      const scale = Math.max(1, (portrait ? .96 : 1.29) / aspect);
      const front = portrait ? .94 : .54;
      const height = portrait ? .91 : .707;
      const side = portrait ? .51 : .92;
      orbitCamera.position.set(length/2-length*front*scale, level+length*height*scale, width/2+length*side*scale);
      orbit.target.set(length/2, level+.65, width/2);
    }
    orbit.update();
    orbit.enableDamping = true;
  }

  function resize() {
    const { clientWidth: width, clientHeight: height } = viewport;
    if (!width || !height) return;
    aspect = width / height;
    renderer.setSize(width, height, false);
    orbitCamera.aspect = aspect;
    walkCamera.aspect = aspect;
    walkCamera.updateProjectionMatrix();
    orbitCamera.updateProjectionMatrix();
    fitPlan();
    if (fitOverview && !walking && mode === 'orbit' && activeArea.id === 'overview') positionCamera();
    invalidate();
  }

  function setView(newMode, area) {
    if (walking) stopWalk();
    mode = newMode;
    activeArea = area;
    closeUp = false;
    fitOverview = mode === 'orbit' && area.id === 'overview';
    if (mode === 'orbit') {
      const inside = area.id !== 'overview';
      layers.walls.checked = inside;
      layers.ceiling.checked = inside;
    } else {
      layers.walls.checked = true;
      layers.ceiling.checked = false;
    }
    layers.stair.checked = true;
    updateInterface();
    showLayers();
    positionCamera();
  }

  function visitSpace(area) {
    layout.finishSpaceSelection();
    if (workspace === 'drawings') setWorkspace('explore');
    if (workspace === 'simulate' && walking && area.pin) spawn(area);
    else setView('orbit', area);
  }
  for (const area of areas) zoneButtons.get(area.id).addEventListener('click', () => visitSpace(area));
  const spaceMap = drawFloor(house, house.components, { onRoom: visitSpace });
  for (const [index, button] of [...spaceMap.querySelectorAll('g[role="button"]')].entries()) {
    mapButtons.set(house.rooms[index].id, button);
  }
  byId('space-map').replaceChildren(spaceMap);
  for (const layer of Object.values(layers)) layer.addEventListener('change', showLayers);
  byId('mode-plan').addEventListener('click', () => {
    if (mode !== 'plan') setView('plan', areas[0]);
  });
  byId('mode-3d').addEventListener('click', () => {
    if (mode !== 'orbit') setView('orbit', activeArea);
  });
  byId('detail-view').addEventListener('click', () => {
    if (!activeArea.detail || mode !== 'orbit') return;
    closeUp = !closeUp;
    updateInterface();
    positionCamera();
  });
  byId('reset-view').addEventListener('click', () => {
    fitOverview = !walking && mode === 'orbit' && activeArea.id === 'overview';
    positionCamera();
  });
  byId('quality').addEventListener('change', event=>{
    const profile = event.target.value;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio,profile==='low'?1:profile==='high'?2:1.75));
    resize();
    showLayers();
  });
  byId('display-style').addEventListener('change',event=>{
    const style = event.target.value;
    byId('service-legend').hidden = style!=='mep';
    for (const group of chunks.values()) {
      for (const mesh of group.children) {
        const { material,service } = mesh.userData;
        mesh.material = style==='wire'?wire:style==='xray'?xray:style==='mep'?(services.get(service) ?? xray):material;
        mesh.castShadow = style==='solid' && !material.transparent && group.name!=='Floor' && group.name!=='Ceiling';
      }
    }
    showLayers();
  });
  byId('exterior-preset').addEventListener('change', event=>{
    const preset = event.target.value;
    if (!preset) return;
    if (workspace==='drawings' || workspace==='simulate') setWorkspace('explore');
    setView(preset==='top'?'plan':'orbit',areas[0]);
    if (preset!=='top') {
      layers.walls.checked = preset!=='iso';
      showLayers();
      const radius = Math.max(length,width)*1.08;
      const direction = {front:[-radius,0],rear:[radius,0],left:[0,-radius],right:[0,radius]}[preset];
      if (direction) {
        fitOverview = false;
        orbitCamera.position.set(length/2+direction[0],level+house.storeys[0].height*.65,width/2+direction[1]);
        orbit.target.set(length/2,level+house.storeys[0].height*.46,width/2);
        orbit.update();
      }
    }
    event.target.value = '';
  });

  function clearTool() {
    selected = undefined;
    measurePoints = [];
    outline.visible = line.visible = false;
    byId('add-issue').hidden = byId('issue-form').hidden = true;
    byId('tool-result').textContent = tool === 'measure'
      ? 'Chọn hai điểm trên bề mặt. Giữ Shift để bắt đỉnh.' : 'Bấm vào một cấu kiện trong mô hình.';
    projectUI.refreshIssues();
    invalidate();
  }

  function showPart(part) {
    selected = part;
    outline.box.min.fromArray(part.bounds.slice(0,3));
    outline.box.max.fromArray(part.bounds.slice(3));
    outline.visible = true;
    const result = byId('tool-result');
    const title = document.createElement('strong');
    title.textContent = part.name + ' · ' + part.id;
    const details = document.createElement('p');
    details.textContent = [kinds[part.kind], dimensions(part).map(format).join(' × ')+' m',
      part.material,evidence[part.state],part.source].join(' · ');
    result.replaceChildren(title,details);
    byId('add-issue').hidden = false;
    byId('issue-form').hidden = true;
    projectUI.refreshIssues(part);
    invalidate();
  }

  function measurementPoint(hit, snap) {
    const point = hit.point.clone();
    if (snap && hit.face) {
      const positions = hit.object.geometry.attributes.position;
      const candidates = [hit.face.a,hit.face.b,hit.face.c].map(i=>hit.object.localToWorld(new THREE.Vector3().fromBufferAttribute(positions,i)));
      candidates.sort((a,b)=>a.distanceToSquared(point)-b.distanceToSquared(point));
      point.copy(candidates[0]);
    }
    if (measurePoints.length === 2) measurePoints = [];
    measurePoints.push(point);
    line.visible = measurePoints.length === 2;
    if (line.visible) {
      line.geometry.dispose();
      line.geometry = new THREE.BufferGeometry().setFromPoints(measurePoints);
      const result = measurement(...measurePoints.map(p=>p.toArray()));
      byId('tool-result').textContent = '3D ' + format(result.distance) + ' m · Ngang '
        + format(result.horizontal) + ' m · Đứng ' + format(result.vertical) + ' m. Đo trên mô hình.';
    } else byId('tool-result').textContent = 'Đã chọn điểm đầu. Chọn điểm thứ hai.';
    invalidate();
  }

  function chooseTool(name) {
    tool = name;
    byId('measure').setAttribute('aria-pressed',String(name==='measure'));
    byId('pick-object').setAttribute('aria-pressed',String(name==='select'));
    clearTool();
  }
  byId('measure').addEventListener('click',()=>chooseTool('measure'));
  byId('pick-object').addEventListener('click',()=>chooseTool('select'));
  byId('clear-tool').addEventListener('click',clearTool);
  byId('section-axis').addEventListener('change',()=>{
    byId('section-position').hidden = !byId('section-axis').value;
    if (mode === 'plan') setView('orbit',areas[0]);
    showLayers();
  });
  byId('section-position').addEventListener('input',showLayers);
  byId('object-search').addEventListener('input',event=>{
    const query = event.target.value.trim().toLowerCase();
    const results = query ? effectiveParts.filter(p=>[p.name,p.id,kinds[p.kind]].some(v=>v.toLowerCase().includes(query))).slice(0,12) : [];
    byId('object-results').replaceChildren(...results.map(part=>{
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = part.id+' · '+part.name;
      button.addEventListener('click',()=>{
        showPart(part);
        setView('orbit',house.rooms.find(r=>r.id===part.room) ?? areas[0]);
        const center = outline.box.getCenter(new THREE.Vector3());
        orbit.target.copy(center);
        orbitCamera.position.copy(center).add(new THREE.Vector3(-1.9,1.2,1.55));
        orbit.update();
      });
      return button;
    }));
  });

  function spawn(area) {
    updateColliders();
    const origin = area.pin ? [area.pin[0],area.pin[2]] : [length*.14,width*.55];
    let safe;
    for (let ring=0; ring<=5 && !safe; ring++) {
      for (let i=0; i<8 && !safe; i++) {
        const x = origin[0]+Math.cos(i*Math.PI/4)*ring*.19;
        const z = origin[1]+Math.sin(i*Math.PI/4)*ring*.19;
        if (canStand(x,z,colliders,[length,width])) safe = [x,z];
      }
    }
    if (safe) feet = safe;
    activeArea = area;
    yaw = -Math.PI/2;
    pitch = 0;
    updateInterface();
    invalidate();
  }

  function updateWalkButtons() {
    byId('walk-first').setAttribute('aria-pressed',String(walking==='first'));
    byId('walk-third').setAttribute('aria-pressed',String(walking==='third'));
    byId('touch-walk').hidden = !walking;
    byId('scene-labels').hidden = Boolean(walking) || !layers.labels.checked || activeArea.id !== 'overview';
    avatar.visible = walking === 'third';
  }

  function stopWalk() {
    walking = null;
    keys.clear();
    orbit.enabled = mode==='orbit';
    if (document.pointerLockElement === renderer.domElement) document.exitPointerLock();
    updateWalkButtons();
    invalidate();
  }

  function walk(kind) {
    if (!walking) {
      setView('orbit',activeArea);
      spawn(activeArea);
    }
    walking = kind;
    orbit.enabled = plan.enabled = false;
    layers.walls.checked = layers.ceiling.checked = true;
    updateWalkButtons();
    showLayers();
    byId('control-hint').textContent = 'WASD để đi · Kéo để nhìn · Shift để chạy';
  }
  byId('walk-first').addEventListener('click',()=>walk('first'));
  byId('walk-third').addEventListener('click',()=>walk('third'));
  byId('eye-height').addEventListener('input',()=>{
    byId('eye-value').textContent = format(Number(byId('eye-height').value))+' m';
    updateColliders();
    invalidate();
  });
  byId('light-preset').addEventListener('change',showLayers);

  function updateColliders() {
    const parts = effectiveParts.map(part=>{
      const state = doorStates.find(d=>d.opening.swing.assembly===part.assembly);
      return state ? {...part,bounds:rotateBoundsY(part.bounds,state.opening.swing.pivot,state.angle)} : part;
    });
    colliders = obstaclesFor(parts,level+Number(byId('eye-height').value),level);
  }

  const yAxis = new THREE.Vector3(0,1,0);
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  function setDoorTransform(state) {
    const {assembly,pivot} = state.opening.swing;
    const anchor = new THREE.Vector3(...pivot);
    const rotated = anchor.clone().applyAxisAngle(yAxis,state.angle);
    for (const group of chunks.values()) {
      for (const mesh of group.children) {
        if (mesh.userData.assembly!==assembly) continue;
        mesh.rotation.y = state.angle;
        mesh.position.copy(anchor).sub(rotated);
      }
    }
    sun.shadow.needsUpdate = true;
    updateColliders();
    invalidate();
  }
  for (const state of doorStates) {
    const button = document.createElement('button');
    button.type = 'button';
    const changeLabel = () => { button.textContent = (state.closed ? 'Mở ' : 'Đóng ') + state.opening.name.toLowerCase(); };
    changeLabel();
    button.addEventListener('click',()=>{
      const [x,,z] = state.opening.swing.pivot;
      const radius = state.opening.end-state.opening.start;
      const message = byId('door-status');
      message.hidden = false;
      if (walking && Math.hypot(feet[0]-x,feet[1]-z)<radius+.24) {
        message.textContent = 'Lùi khỏi vùng quay của cánh cửa trước khi thao tác.';
        return;
      }
      state.closed = !state.closed;
      const end = state.closed ? state.opening.swing.closedAngle : 0;
      if (reducedMotion.matches) {
        state.angle = end;
        state.motion = null;
        setDoorTransform(state);
      } else {
        state.motion = {from:state.angle,end,start:performance.now()};
        invalidate();
      }
      message.textContent = (state.closed ? 'Đóng ' : 'Mở ') + state.opening.name.toLowerCase() + ' theo trục ước lượng.';
      changeLabel();
    });
    byId('door-controls').append(button);
  }
  const isMotionKey = code => ['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowLeft','ArrowDown','ArrowRight','ShiftLeft','ShiftRight'].includes(code);
  window.addEventListener('keydown', event=>{
    if (walking && isMotionKey(event.code) && !event.target.closest('input, select, textarea, dialog')) {
      event.preventDefault();
      keys.add(event.code);
      invalidate();
    }
  });
  window.addEventListener('keyup',event=>{ if (keys.delete(event.code)) invalidate(); });
  window.addEventListener('blur',()=>keys.clear());
  document.addEventListener('visibilitychange',()=>{ keys.clear(); lastFrame=0; invalidate(); });
  for (const button of byId('touch-walk').querySelectorAll('button')) {
    const key = button.dataset.walk;
    button.addEventListener('pointerdown',event=>{ button.setPointerCapture(event.pointerId); keys.add(key); invalidate(); });
    const release = ()=>{ if (keys.delete(key)) invalidate(); };
    button.addEventListener('lostpointercapture',release);
    button.addEventListener('pointerup',release);
    button.addEventListener('pointercancel',release);
  }
  function turn(dx,dy) {
    yaw -= dx*.004;
    pitch = THREE.MathUtils.clamp(pitch - dy*.003,-1.05,1.05);
    invalidate();
  }
  renderer.domElement.addEventListener('dblclick',()=>{
    if (walking==='first' && renderer.domElement.requestPointerLock) {
      try { renderer.domElement.requestPointerLock()?.catch(()=>{}); } catch { /* Drag stays available. */ }
    }
  });
  document.addEventListener('mousemove',event=>{
    if (walking && document.pointerLockElement===renderer.domElement) turn(event.movementX,event.movementY);
  });
  let dragPoint;
  renderer.domElement.addEventListener('pointermove',event=>{
    if (!walking || !dragPoint || document.pointerLockElement===renderer.domElement) return;
    turn(event.clientX-dragPoint[0],event.clientY-dragPoint[1]);
    dragPoint = [event.clientX,event.clientY];
  });
  function animateWalk(delta,time) {
    if (!needsRender && !keys.size) return;
    const forward = Number(keys.has('KeyW') || keys.has('ArrowUp')) - Number(keys.has('KeyS') || keys.has('ArrowDown'));
    const strafe = Number(keys.has('KeyD') || keys.has('ArrowRight')) - Number(keys.has('KeyA') || keys.has('ArrowLeft'));
    const direction = new THREE.Vector3(-Math.sin(yaw),0,-Math.cos(yaw));
    const running = keys.has('ShiftLeft') || keys.has('ShiftRight');
    const distance = delta*(running?2.45:1.43) / Math.max(1,Math.hypot(forward,strafe));
    if (forward || strafe) {
      feet = moveOnFloor(feet,(direction.x*forward-direction.z*strafe)*distance,
        (direction.z*forward+direction.x*strafe)*distance,colliders,[length,width]);
      invalidate();
    }
    if (!needsRender) return;
    const eye = Number(byId('eye-height').value);
    const target = new THREE.Vector3(feet[0],level+eye,feet[1]);
    walkCamera.position.copy(target);
    if (walking === 'third') {
      avatar.position.set(feet[0],level,feet[1]);
      avatar.rotation.y = yaw;
      avatar.scale.setScalar(eye/1.65);
      legs.forEach((leg,index)=>{ leg.rotation.x = (forward||strafe)?Math.sin(time*(running?.013:.009)+index*Math.PI)*.39:0; });
      let back = .26;
      while (back < 1.8 && canStand(feet[0]-direction.x*back,feet[1]-direction.z*back,colliders,[length,width],.10)) back += .08;
      back = Math.max(.12,back-.08);
      walkCamera.position.addScaledVector(direction,-back);
      walkCamera.position.y += .24 + .29*Math.max(0,-pitch);
      walkCamera.lookAt(target.addScaledVector(direction,.68));
    } else {
      direction.y = Math.tan(pitch);
      walkCamera.lookAt(target.add(direction));
    }
    minimapMarker.style.left = (feet[0]+.25)/(length+.5)*100+'%';
    minimapMarker.style.top = (feet[1]+.25)/(width+.5)*100+'%';
    minimapMarker.style.rotate = (-yaw)+'rad';
  }

  renderer.domElement.addEventListener('pointerdown', (event) => {
    pointerStart = event.isPrimary && event.button === 0 ? [event.clientX, event.clientY] : undefined;
    if (walking && pointerStart) {
      dragPoint = pointerStart;
      renderer.domElement.setPointerCapture(event.pointerId);
    }
  });
  renderer.domElement.addEventListener('pointercancel', () => { pointerStart = dragPoint = undefined; });
  renderer.domElement.addEventListener('pointerup', (event) => {
    const start = pointerStart;
    pointerStart = dragPoint = undefined;
    if (walking || !start || !event.isPrimary
      || Math.hypot(event.clientX - start[0], event.clientY - start[1]) > 5) return;
    const bounds = viewport.getBoundingClientRect();
    pointer.set(2 * (event.clientX - bounds.left) / bounds.width - 1,
      1 - 2 * (event.clientY - bounds.top) / bounds.height);
    const activeCamera = mode === 'plan' ? planCamera : orbitCamera;
    activeCamera.updateMatrixWorld();
    scene.updateMatrixWorld();
    raycaster.setFromCamera(pointer, activeCamera);
    if (workspace === 'inspect') {
      const visible = [...chunks.values()].filter(group=>group.visible);
      const hit = raycaster.intersectObjects(visible,true).find(item=>renderer.clippingPlanes.every(plane=>plane.distanceToPoint(item.point)>=-.0001));
      if (hit && tool === 'measure') measurementPoint(hit,event.shiftKey);
      else if (hit) {
        const range = hit.object.userData.ranges?.find(item=>hit.faceIndex<item.end);
        if (range) showPart(effectiveParts.find(p=>p.id===range.part.id) ?? range.part);
      }
      return;
    }
    if (activeArea.id !== 'overview' || workspace !== 'explore') return;
    const floor = chunks.get('Floor');
    const hit = raycaster.intersectObject(floor, true)[0];
    if (!hit) return;
    const { x, z } = hit.point;
    const area = roomAt(house.rooms,x,z);
    if (area) setView('orbit', area);
  });

  function renderMinimap() {
    byId('minimap').replaceChildren(drawFloor(house,effectiveParts,{onRoom:room=>{
      if (walking) spawn(room); else { setView('orbit',room); walk('first'); }
    }}),minimapMarker);
  }
  const projectUI = wireWorkspace(house,{
    selected:()=>selected,
    parts:()=>effectiveParts,
    scenario(scenario) {
      effectiveParts = renovationParts(house,scenario);
      for (const group of chunks.values()) {
        for (const mesh of group.children) mesh.position.fromArray(scenario?.offsets[mesh.userData.assembly] ?? [0,0,0]);
      }
      for (const state of doorStates) setDoorTransform(state);
      showLayers();
      renderMinimap();
    },
    view:()=>mode==='orbit' && !walking ? {position:orbitCamera.position.toArray(),target:orbit.target.toArray(),fov:orbitCamera.fov} : null,
    restoreView(view) {
      setWorkspace('explore');
      setView('orbit',areas[0]);
      fitOverview = false;
      orbitCamera.position.fromArray(view.position);
      orbit.target.fromArray(view.target);
      orbitCamera.fov = view.fov;
      orbitCamera.updateProjectionMatrix();
      orbit.update();
    },
    async exportGLB() {
      const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js');
      const source = createModel(house,effectiveParts);
      const resources = new Set();
      source.traverse(object=>{ if (object.isMesh) { resources.add(object.geometry); resources.add(object.material); } });
      try {
        const data = await new GLTFExporter().parseAsync(source,{binary:true});
        downloadFile('phong-house.glb',data,'model/gltf-binary');
      } finally { for (const resource of resources) resource.dispose(); }
    },
    async exportPNG() {
      if (workspace==='drawings') throw new Error('Dùng xuất SVG hoặc In / PDF trong Bản vẽ.');
      renderer.render(scene,walking?walkCamera:mode==='plan'?planCamera:orbitCamera);
      const output = await new Promise(resolve=>renderer.domElement.toBlob(resolve,'image/png'));
      if (!output) throw new Error('Không tạo được ảnh.');
      downloadFile('phong-house.png',output,'image/png');
    },
  });

  function setWorkspace(next) {
    if (walking) stopWalk();
    const wasRenovating = workspace === 'renovate';
    workspace = next;
    if (wasRenovating && next!=='renovate') projectUI.restoreBaseline();
    clearTool();
    for (const button of byId('workspace-tabs').querySelectorAll('button')) {
      const active = button.dataset.workspace===next;
      button.setAttribute('aria-pressed',String(active));
      if (active) layout.setWorkspace(next, button.textContent.trim());
      if (button.dataset.workspace!=='explore') byId(button.dataset.workspace+'-panel').hidden = !active;
    }
    byId('drawing-stage').hidden = next!=='drawings';
    const stage = viewport.parentElement;
    stage.classList.toggle('drawing-mode',next==='drawings');
    if (next==='drawings') projectUI.refreshDrawing();
    if (next==='renovate') projectUI.enterRenovation();
    if (next==='simulate') { renderMinimap(); walk('first'); }
    else updateInterface();
    showLayers();
  }
  for (const button of byId('workspace-tabs').querySelectorAll('button')) {
    button.addEventListener('click',()=>setWorkspace(button.dataset.workspace));
  }
  sun.shadow.autoUpdate = false;
  resize();
  new ResizeObserver(resize).observe(viewport);
  setView('orbit', areas[0]);
  status.hidden = true;
  function renderFrame(time) {
    frameId = 0;
    if (document.hidden) return;
    const delta = lastFrame ? Math.min((time-lastFrame)/1000,.05) : 0;
    lastFrame = time;
    const camera = walking ? walkCamera : mode === 'plan' ? planCamera : orbitCamera;
    for (const state of doorStates) {
      const motion = state.motion;
      if (!motion) continue;
      const ratio = THREE.MathUtils.clamp((time-motion.start)/300,0,1);
      state.angle = THREE.MathUtils.lerp(motion.from,motion.end,ratio*ratio*(3-2*ratio));
      if (ratio===1) state.motion = null;
      setDoorTransform(state);
    }
    if (walking) animateWalk(delta,time);
    else (mode === 'plan' ? plan : orbit).update();
    if (!needsRender) return;
    needsRender = false;
    if (workspace==='drawings') return;
    renderer.render(scene, camera);
    renderer.domElement.dataset.drawCalls = renderer.info.render.calls;
    renderer.domElement.dataset.triangles = renderer.info.render.triangles;
    renderer.domElement.dataset.frames = String(Number(renderer.domElement.dataset.frames ?? 0)+1);
    if (byId('scene-labels').hidden) return;
    const width = viewport.clientWidth;
    const height = viewport.clientHeight;
    for (const { element, position } of pins.values()) {
      projected.copy(position).project(camera);
      element.hidden = projected.z > 1 || Math.abs(projected.x) > .95 || Math.abs(projected.y) > .87;
      element.style.transform = 'translate(-50%, -50%) translate('
        + ((projected.x + 1) * width / 2) + 'px, ' + ((1 - projected.y) * height / 2) + 'px)';
    }
  }
}

updateInterface();
initializeViewer().catch((error) => {
  console.error(error);
  status.textContent = 'Không mở được mô hình 3D. Hãy mở trang qua máy chủ HTTP trên trình duyệt hỗ trợ WebGL 2.';
});
