import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { validateHouse, roomAt, measurement, dimensions, evidence, kinds, renovationParts, rotateBoundsY, assemblyEntity, validatePlacement } from './domain/house.js';
import { createBatchedModel, createModel } from './engine/model.js';
import { createSite } from './domain/site.js';
import { createInterior } from './domain/interior.js';
import { facadeMaterials, groundFacade } from './domain/facade.js';
import { overviewFrame, roomFov } from './engine/camera.js';
import { canStand, moveOnFloor, moveOnStairs, obstaclesFor, cameraTravel } from './engine/navigation.js';
import { createAvatar } from './engine/avatar.js';
import { drawFloor, drawUpperFloor, downloadFile } from './engine/drawings.js';
import { createUpperFloor } from './domain/upper-floor.js';
import { createUpperPreview } from './engine/upper-preview.js';
import { wireWorkspace } from './workspace.js';
import { createWorkspaceLayout } from './workspace-layout.js';
import { planePosition } from './domain/sections.js';

const houseUrl = new URL(location.search === '?sample' ? '../data/sample.json' : '../data/house.json', import.meta.url);
const photoUrl = (name) => new URL('./assets/home/' + name, import.meta.url);
const sectionHeight = 1.48;
const isStairBayCeiling = part=>part.layer==='Ceiling' && part.name.startsWith('Stair bay');

const byId = (id) => document.getElementById(id);
const status = byId('stage-status');
const house = await fetch(houseUrl).then(r => {
  if (!r.ok) throw new Error('Không đọc được dữ liệu dự án.');
  return r.json();
}).then(validateHouse).catch(error => { status.textContent = error.message; throw error; });
const storey = house.storeys[0];
const [length, width] = storey.footprint;
const { level } = storey;
const format = (value) => value.toLocaleString('vi-VN', { maximumFractionDigits: 3 });
byId('footprint').textContent = format(length) + ' × ' + format(width) + ' m';
byId('storey-title').textContent = house.storeys[0].name;
if (house.sample) {
  byId('project-state').lastChild.textContent = ' DỮ LIỆU MINH HỌA';
  byId('open-sources').hidden = true;
  byId('open-zone-photo').hidden = true;
}
const areas = [house.overview, ...house.rooms];
const entryRoom = house.sample ? undefined : house.rooms.find(room=>room.id==='living');
const upperConcept = createUpperFloor(house);
const site = upperConcept && createSite(house);
const interior = createInterior(house,upperConcept);
byId('workspace-tabs').querySelector('[data-workspace="upper"]').hidden = !upperConcept;
byId('show-both-floors').hidden = !upperConcept;
const bothFloorsLink = '#hai-tang';
const facadeLink = '#mat-tien';
const siteLink = '#ngoai-nha';
const interiorLink = '#noi-that';
const upperPlanLink = '#lau-2-moi';
const furnishedLivingView = {eye:[.91,1.64,4.52],look:[2.65,1.02,.94],fov:58};
const presentationLinks = {house:bothFloorsLink,facade:facadeLink,site:siteLink};
const linkedPresentation = ()=>Object.keys(presentationLinks).find(key=>presentationLinks[key]===location.hash);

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
const upperSource = upperConcept?.house.overview;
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

  if (area.pin) {
    const element = document.createElement('div');
    element.className = 'scene-label';
    element.textContent = area.number;
    byId('scene-labels').append(element);
    pins.set(area.id, { element, position: new THREE.Vector3(...area.pin) });
  }
}
const photoAreas = upperSource ? [areas[0],upperSource,...house.rooms] : areas;
for (const area of photoAreas) {
  const photo = document.createElement('button');
  photo.type = 'button';
  photo.textContent = area===upperSource ? 'Bản vẽ lầu 2' : area.id==='overview' ? 'Bản vẽ tay' : area.name;
  photo.addEventListener('click', () => selectPhoto(area));
  byId('source-tabs').append(photo);
  photoButtons.set(area.id, photo);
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
  const isPlan = area.id === 'overview' || area===upperSource;
  image.src = photoUrl(area.photo);
  image.alt = area===upperSource ? 'Bản vẽ tay lầu 2 mới' : isPlan
    ? 'Bản vẽ tay nhà và phương án lên tầng' : 'Ảnh hiện trạng ' + area.name.toLowerCase();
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

function updateInterface(walking = false) {
  const groundAreaId = areas.includes(activeArea) ? activeArea.id : undefined;
  for (const [id, button] of zoneButtons) button.setAttribute('aria-current', String(id === groundAreaId));
  for (const [id, button] of mapButtons) button.setAttribute('aria-pressed', String(id === groundAreaId));
  byId('mode-3d').setAttribute('aria-pressed', String(mode === 'orbit'));
  byId('mode-plan').setAttribute('aria-pressed', String(mode === 'plan'));
  const viewName = activeArea.id === 'overview' ? 'Toàn cảnh tầng trệt' : activeArea.name;
  byId('view-caption').textContent = viewName;
  byId('inspector-context').textContent = workspace === 'drawings' ? house.storeys[0].name : viewName;
  byId('estimate-note').textContent = activeArea.note;
  const roomSize = byId('ground-room-size');
  roomSize.hidden = !house.rooms.includes(activeArea);
  if (!roomSize.hidden) {
    const [x0,z0,x1,z1] = activeArea.bounds;
    const title = activeArea.id==='stair' ? 'Khoang thang trong mô hình' : 'Lọt lòng trong mô hình';
    roomSize.textContent = title+' '+format(x1-x0)+' × '+format(z1-z0)+' m';
  }
  byId('open-zone-photo').hidden = house.sample || !activeArea.photo;
  const detailButton = byId('detail-view');
  detailButton.hidden = walking || !activeArea.detail || mode !== 'orbit';
  detailButton.setAttribute('aria-pressed', String(closeUp));
  detailButton.textContent = closeUp ? 'Về góc nhìn khu vực' : activeArea.detail?.label ?? '';
  const pointerHint = mode === 'plan' ? 'Kéo để dịch · Cuộn để thu phóng' : 'Kéo để xoay · Cuộn để thu phóng';
  byId('control-hint').textContent = walking ? 'WASD để đi · Kéo để nhìn · Shift để chạy' : pointerHint;
  byId('entry-view').hidden = workspace !== 'explore' && workspace !== 'simulate';
  byId('plan-dimensions').toggleAttribute('hidden',mode !== 'plan' || workspace !== 'explore');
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
        ? 222 + 9 * grain + 6 * Math.sin(tau * (31 * u + .23 * wave)) + 15 * noise
        : kind === 'plaster' ? 245 + 2 * wave + 9 * noise
        : 244 + 3 * wave - 5 * Math.pow(Math.max(0, vein), 12) + 8 * noise;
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
  const plaster = surfaceTexture('plaster');
  const landscape = landscapeTexture();
  const surfaceMaps = new Map();
  const dataMaps = new Map([wood,stone,wallTile,trim,plaster].map(texture=>{
    const data = texture.clone();
    data.colorSpace = THREE.NoColorSpace;
    data.needsUpdate = true;
    return [texture,data];
  }));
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
      const isPlaster = material.name === 'Plaster';
      if (timber || tile || isPlaster) {
        material.map = timber ? wood : border ? trim : grouted ? wallTile : isPlaster ? plaster : stone;
        surfaceMaps.set(material,{map:dataMaps.get(material.map),scale:timber ? .018 : isPlaster ? .009 : .013});
        for (let i = 0; i < position.count; i++) {
          const horizontal = Math.abs(normal.getY(i)) > .9;
          const xFace = Math.abs(normal.getX(i)) > .9;
          const uScale = timber ? 2.6 : grouted ? 1.66 : isPlaster ? .72 : 1.8;
          const vScale = timber ? .65 : isPlaster ? .72 : 1.8;
          const v = horizontal ? position.getZ(i) : position.getY(i);
          uv[2 * i] = (xFace ? position.getZ(i) : position.getX(i)) * uScale;
          uv[2 * i + 1] = border ? (v < 1.10 ? v - 1.04 : v - 1.14) / .055 : v * vScale;
        }
      }
      geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      const part = object.userData.component;
      const service = ['electrical','plumbing','lighting'].includes(part.kind) ? part.kind : '';
      const stairCeiling = isStairBayCeiling(part);
      const key = JSON.stringify([material.name, part.assembly, service, stairCeiling]);
      if (!meshBatches.has(key)) meshBatches.set(key, { material, geometries: [], ranges: [], count: 0, assembly: part.assembly, service, stairCeiling });
      const batch = meshBatches.get(key);
      batch.geometries.push(geometry);
      batch.count += (geometry.index?.count ?? position.count) / 3;
      batch.ranges.push({ end: batch.count, part });
    });
    for (const { material, geometries, ranges, assembly, service, stairCeiling } of meshBatches.values()) {
      const mesh = new THREE.Mesh(mergeGeometries(geometries), material);
      mesh.userData = { ranges, assembly, service, material, stairCeiling };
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
  return { batches, planCuts, surfaceMaps };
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
  sun.shadow.normalBias = .019;
  sun.shadow.bias = -.00015;
  const ambient = new THREE.HemisphereLight('#faf5e8', '#90988b', 1.48);
  scene.add(sun, sun.target, ambient);
  const roomLights = [
    [2.8, 2.62, 4.1, 16], [5.8, 2.62, 2.8, 9], [8.05, 2.51, 4.78, 13],
    [8.7, 2.52, 1.92, 8], [12.85, 2.61, 1.12, 18],
  ].map(([x, y, z, power]) => {
    const light = new THREE.PointLight('#fff4df', power, 6, 2);
    light.position.set(x, y, z);
    scene.add(light);
    return light;
  });
  const windowFill = house.openings.filter(opening=>opening.kind==='window').map(opening=>{
    const wallSpan = opening.axis==='x' ? width : length;
    const inward = opening.offset>wallSpan/2 ? -1 : 1;
    const inset = opening.offset + inward*.65;
    const center = (opening.start+opening.end)/2;
    const elevation = (opening.sill+opening.head)/2+.12;
    const aperture = opening.end-opening.start;
    const light = new THREE.PointLight('#fff4df',Math.min(18,aperture*11),5.4,2);
    light.position.set(opening.axis==='x'?center:inset,elevation,opening.axis==='x'?inset:center);
    // Directional falloff from the opening gives the floor and the far wall
    // a daylight cue without placing invented scenery outside the windows.
    const beam = new THREE.SpotLight('#eaf3ff',Math.min(31,aperture*18),5.8,.59,.9,2);
    const outside = opening.offset-inward*.28;
    const floorTarget = opening.offset+inward*1.65;
    beam.position.set(opening.axis==='x'?center:outside,elevation,opening.axis==='x'?outside:center);
    beam.target.position.set(opening.axis==='x'?center:floorTarget,level+.12,opening.axis==='x'?floorTarget:center);
    scene.add(light,beam,beam.target);
    return {light,beam};
  });
  const sky = new THREE.Color('#dce8ee');
  const nightSky = new THREE.Color('#202c39');
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(38, 38), new THREE.ShadowMaterial({ opacity: .19 }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(length/2, level-.201, width/2);
  shadow.receiveShadow = true;
  scene.add(shadow);

  const { batches: chunks, planCuts, surfaceMaps } = batchModel(createModel(house));
  const gypsumMaterials = new Set(
    (chunks.get('Ceiling')?.children ?? []).map(mesh=>mesh.material).filter(material=>material.name==='Gypsum ceiling')
  );
  const floorMaterials = new Map([...surfaceMaps.keys()]
    .filter(material=>material.name.startsWith('Floor tile')).map(material=>[material,material.roughness]));
  // Daylight finish calibrated to the interior photos. A small diffuse fill
  // on these materials approximates bounced light in the shaded corridor.
  const daylightWallFinishes = {
    Plaster: ['#f4f3f0', .036],
    'Slate tile': ['#81878c', .065],
    'Kitchen tile': ['#c5cac9', .04],
  };
  const wallMaterials = [...surfaceMaps.keys()].flatMap(material=>{
    const finish = daylightWallFinishes[material.name];
    if (!finish) return [];
    const [tint,fill] = finish;
    return [{ material, base:material.color.clone(), daylight:new THREE.Color(tint), fill }];
  });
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
  let fitPreset = true;
  let upperPreview;
  let siteModel;
  let siteHorizon;
  let interiorModels;
  let interiorEnabled = false;
  let upperView = 'model';
  let upperPresentation = 'house';
  let siteFenceSide = false;
  let upperRoom;
  const upperZoneButtons = new Map();
  let needsRender = true;
  let frameId = 0;
  let effectiveParts = house.components;
  let placementDrag;
  const entityPivots = new Map(house.assemblies.map(a=>[a.id,assemblyEntity(house,house.components,a.id)?.pivot]));
  let selected;
  let tool = 'select';
  let measurePoints = [];
  let walking = null;
  let walkStart = areas[0];
  let yaw = -Math.PI/2;
  let pitch = 0;
  let feet = [length*.14, width*.55];
  let footLevel = level;
  let cameraLevel = level;
  let walkDeck = 'ground';
  let walkStartAtStair = false;
  let walkMapOutdoor = false;
  let stairColliders = [];
  const walkSurfaces = [...(upperConcept?.walkSurfaces ?? []),...(site?.walkSurfaces ?? [])];
  let colliders = [];
  let cameraObstacles = [];
  let followDistance = 0;
  let viewYaw = yaw;
  let viewPitch = pitch;
  const walkVelocity = new THREE.Vector2();
  let lastFrame = 0;
  const doorStates = [
    ...house.openings.filter(o=>o.swing).map(opening=>({opening,deck:'ground',angle:0,closed:false,motion:null})),
    ...(upperConcept?.house.openings ?? []).filter(o=>o.swing)
      .map(opening=>({opening,deck:'upper',angle:opening.swing.closedAngle,closed:true,motion:null})),
  ];
  const doorByAssembly = new Map(doorStates.map(state=>[state.opening.swing.assembly,state]));
  const keys = new Set();
  const walkCamera = new THREE.PerspectiveCamera(66,1,.04,100);
  const entrance = house.openings.find(opening=>opening.kind==='door' && opening.axis==='z' && opening.offset<.3);
  const entrancePoint = entrance ? [entrance.offset+.48,(entrance.start+entrance.end)/2] : [.55,width/2];
  const dimensionGuides = [
    { element:byId('plan-length'), value:length, start:[0,level,width+.46], end:[length,level,width+.46] },
    { element:byId('plan-width'), value:width, start:[-.48,level,0], end:[-.48,level,width], vertical:true },
  ].map(guide=>({
    ...guide, path:guide.element.querySelector('path'), label:guide.element.querySelector('text'),
    a:new THREE.Vector3(), b:new THREE.Vector3(),
  }));
  for (const guide of dimensionGuides) guide.label.textContent = format(guide.value) + ' m';
  const {avatar,animate:animateAvatar} = createAvatar();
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
  orbit.addEventListener('start', () => { fitPreset = false; });
  plan.addEventListener('change', invalidate);

  function upperRoofVisible() {
    return workspace==='upper' && upperView!=='plan' && byId('upper-roof').checked;
  }

  function showLayers() {
    const inPlan = mode === 'plan';
    const upper = workspace==='upper';
    const stack = upper && upperView==='stack';
    const roof = upperRoofVisible();
    const stackRoof = stack && roof;
    const roofButton = byId('toggle-upper-roof');
    roofButton.hidden = !upper || upperView==='plan';
    roofButton.setAttribute('aria-pressed',String(roof));
    const connected = Boolean(walking && upperConcept);
    const showInterior = interiorVisible();
    if (workspace==='explore' && !house.sample) {
      byId('project-state').lastChild.textContent = showInterior?' NỘI THẤT ĐỀ XUẤT':' HIỆN TRẠNG';
    }
    const showSite = Boolean(siteModel && (connected || stack && upperPresentation==='site'));
    const inside = !upper && (walking || activeArea.id !== 'overview') && !inPlan;
    const axis = workspace === 'inspect' ? byId('section-axis').value : '';
    for (const [name, group] of chunks) {
      group.visible = !upper || stack;
      if (name === 'Ceiling') {
        group.visible &&= !upper && !inPlan && layers.ceiling.checked;
        for (const mesh of group.children) mesh.visible = !(connected && mesh.userData.stairCeiling);
      }
      if (name === 'Right wall' || name === 'Front wall') group.visible &&= stackRoof || (!upper && layers.walls.checked);
      if (name === 'Stair facade') group.visible &&= upper || layers.stair.checked;
      const cut = planCuts.get(name);
      if (cut) cut.visible = inPlan && group.visible;
    }
    if (upperPreview) {
      upperPreview.model.visible = upper && upperView!=='plan' && !roof;
      upperPreview.full.visible = connected || roof;
      upperPreview.showExterior(roof,stackRoof);
      const furniture = upperPreview.model.children[0].children.find(group=>group.name==='Furniture');
      if (furniture) furniture.visible = !showInterior;
      for (const mesh of upperPreview.full.children) {
        if (mesh.name==='Furniture') mesh.visible = !showInterior;
      }
    }
    if (showInterior) ensureInteriorModels();
    if (interiorModels) {
      interiorModels.ground.visible = showInterior && (!upper || stack);
      interiorModels.upper.visible = showInterior && (connected || upper && upperView!=='plan');
    }
    if (siteModel) {
      siteModel.visible = showSite;
      siteHorizon.visible = connected;
      for (const mesh of siteModel.children) {
        if (mesh.name==='Canopy') mesh.visible = connected || byId('site-canopy').checked;
      }
    }
    if (upper) renderer.clippingPlanes = [];
    else if (inPlan) renderer.clippingPlanes = planClipping;
    else if (axis) {
      const vector = new THREE.Vector3();
      vector[axis] = -1;
      const distance = planePosition(house.storeys[0], axis, byId('section-position').valueAsNumber);
      renderer.clippingPlanes = [new THREE.Plane(vector, distance)];
    } else renderer.clippingPlanes = [];
    const shadows = !inPlan && byId('quality').value!=='low' && byId('display-style').value==='solid';
    sun.castShadow = shadows;
    shadow.visible = !showSite && shadows && (!upper || stack);
    Object.assign(sun.shadow.camera,showSite
      ? {left:-16,right:16,top:12,bottom:-12}
      : {left:-12,right:12,top:9,bottom:-9});
    sun.shadow.camera.updateProjectionMatrix();
    const night = workspace === 'simulate' && byId('light-preset').value === 'night';
    const firstPerson = walking==='first';
    const firstPersonDay = firstPerson && !night;
    for (const light of roomLights) light.visible = night;
    for (const {light,beam} of windowFill) {
      light.visible = Boolean(inside && !night && !firstPerson);
      beam.visible = firstPersonDay;
    }
    scene.background = firstPerson ? (night ? nightSky : sky) : null;
    renderer.toneMappingExposure = firstPersonDay ? 1.02 : 1.22;
    sun.intensity = night ? .08 : inside ? .9 : 2.15;
    scene.environmentIntensity = night ? .13 : firstPersonDay ? .38 : .32;
    ambient.intensity = night ? .38 : firstPersonDay ? 1.14 : 1.48;
    for (const [material,roughness] of floorMaterials) {
      material.roughness = firstPersonDay ? roughness*.72 : roughness;
    }
    for (const {material,base,daylight,fill} of wallMaterials) {
      material.color.copy(firstPersonDay ? daylight : base);
      material.emissive.copy(daylight);
      material.emissiveIntensity = firstPersonDay ? fill : 0;
    }
    for (const material of gypsumMaterials) {
      material.emissive.copy(material.color);
      material.emissiveIntensity = !night && inside ? .42 : 0;
    }
    const low = byId('quality').value === 'low';
    for (const [material, surface] of surfaceMaps) {
      const bump = low ? null : surface.map;
      const roughness = byId('quality').value === 'high' ? surface.map : null;
      if (material.bumpMap !== bump || material.roughnessMap !== roughness) {
        material.bumpMap = bump;
        material.bumpScale = surface.scale;
        material.roughnessMap = roughness;
        material.needsUpdate = true;
      }
    }
    byId('scene-labels').hidden = upper || !layers.labels.checked || inside;
    // Only update the static shadow map when the visible geometry changes.
    sun.shadow.needsUpdate = true;
    invalidate();
  }

  function interiorVisible() {
    return interiorEnabled && ['explore','simulate','upper'].includes(workspace)
      && (workspace==='upper' || byId('display-style').value==='solid');
  }

  function ensureInteriorModels() {
    if (interiorModels || !interior) return;
    interiorModels = {
      ground:createBatchedModel(interior.model,interior.groundParts),
      upper:createBatchedModel(interior.model,interior.upperParts),
    };
    const grain = surfaceTexture('wood');
    for (const model of Object.values(interiorModels)) {
      for (const mesh of model.children) {
        if (mesh.material.name.endsWith('wood')) mesh.material.map = grain;
      }
      scene.add(model);
    }
  }

  function furnishedUpper() {
    if (!interiorVisible()) return upperConcept;
    const base = upperConcept.house;
    return {...upperConcept,house:{...base,materials:{...base.materials,...interior.model.materials},
      components:[...base.components.filter(part=>part.layer!=='Furniture'),...interior.upperParts]}};
  }

  function renderUpperPlan() {
    byId('upper-plan').replaceChildren(drawUpperFloor(furnishedUpper(),chooseUpperRoom));
  }

  function setInterior(enabled) {
    interiorEnabled = enabled;
    for (const toggle of document.querySelectorAll('[data-interior-toggle]')) toggle.checked = enabled;
    if (!enabled && location.hash===interiorLink) clearUpperLink();
    if (workspace==='upper') {
      renderUpperPlan();
      chooseUpperRoom(upperRoom);
    }
    if (walking) {
      updateColliders();
      delete byId('walk-floor').dataset.deck;
      const upstairs = walkDeck==='upper';
      const rooms = upstairs?upperConcept.house.rooms:house.rooms;
      const room = roomAt(rooms,...feet);
      const additions = upstairs?interior.upperParts:interior.groundParts;
      const blockers = obstaclesFor(additions,footLevel+Number(byId('eye-height').value),footLevel);
      if (enabled && room && !canStand(...feet,blockers,[length,width])) spawn(room);
    }
    showLayers();
  }

  function openInterior() {
    setWorkspace('explore');
    setInterior(true);
    setView('orbit',house.rooms.find(room=>room.id==='living'));
  }

  function ensureUpperPreview() {
    if (upperPreview || !upperConcept) return;
    upperPreview = createUpperPreview(upperConcept,house);
    scene.add(upperPreview.model,upperPreview.full,upperPreview.entry);
    for (const mesh of upperPreview.full.children) {
      if (mesh.material?.name==='Gypsum ceiling') gypsumMaterials.add(mesh.material);
    }
    if (site) {
      siteModel = createBatchedModel(site.model,site.parts);
      siteModel.visible = false;
      siteHorizon = new THREE.Mesh(new THREE.PlaneGeometry(180,180),
        new THREE.MeshStandardMaterial({color:'#9da889',roughness:1}));
      siteHorizon.rotation.x = -Math.PI/2;
      siteHorizon.position.set(length/2,level-.183,width/2);
      siteHorizon.visible = false;
      scene.add(siteModel,siteHorizon);
    }
  }

  function fitPlan() {
    const halfHeight = Math.max(width*.67, length*.574 / aspect);
    planCamera.left = -halfHeight * aspect;
    planCamera.right = halfHeight * aspect;
    planCamera.top = halfHeight;
    planCamera.bottom = -halfHeight;
    planCamera.updateProjectionMatrix();
  }

  function showPlanDimensions() {
    if (byId('plan-dimensions').hasAttribute('hidden')) return;
    const {clientWidth,clientHeight} = viewport;
    for (const {element,path,label,a,b,start,end,vertical} of dimensionGuides) {
      a.fromArray(start).project(planCamera);
      b.fromArray(end).project(planCamera);
      const firstX = (a.x+1)*clientWidth/2, lastX = (b.x+1)*clientWidth/2;
      const x1 = vertical ? Math.max(17,firstX) : firstX;
      const x2 = vertical ? x1 : lastX;
      const y1 = (1-a.y)*clientHeight/2, y2 = (1-b.y)*clientHeight/2;
      element.style.display = firstX<0 || x2>clientWidth-10 || y1<58 || y2>clientHeight-55 ? 'none' : '';
      const dx = vertical ? 4 : 0, dy = vertical ? 0 : 4;
      path.setAttribute('d', `M ${x1} ${y1} L ${x2} ${y2}
        M ${x1-dx} ${y1-dy} l ${2*dx} ${2*dy}
        M ${x2-dx} ${y2-dy} l ${2*dx} ${2*dy}`);
      const x = (x1+x2)/2 - (vertical ? 10 : 0);
      const y = (y1+y2)/2 + (vertical ? 0 : 11);
      label.setAttribute('transform',`translate(${x} ${y}) rotate(${vertical ? -90 : 0})`);
    }
  }

  function positionCamera() {
    if (workspace==='upper') { positionUpperCamera(); return; }
    if (walking) {
      if (walkStartAtStair) startAtStair();
      else spawn(walkStart);
      return;
    }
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
    const cameraView = closeUp ? activeArea.detail
      : interiorVisible() && activeArea===entryRoom ? furnishedLivingView : activeArea;
    orbitCamera.fov = !cameraView.eye ? 43
      : closeUp ? cameraView.fov ?? 47
        : roomFov(aspect,cameraView===entryRoom?94:74,cameraView.fov ?? 47,85);
    orbitCamera.updateProjectionMatrix();
    orbit.enableDamping = false;
    orbit.update();
    if (cameraView.eye) {
      orbitCamera.position.set(...cameraView.eye);
      orbit.target.set(...cameraView.look);
    } else {
      const { position, target } = overviewFrame(storey,aspect,orbitCamera.fov);
      orbit.maxDistance = Math.max(43,position.distanceTo(target)*1.3);
      orbitCamera.position.copy(position);
      orbit.target.copy(target);
    }
    orbit.update();
    orbit.enableDamping = true;
  }

  function updateWalkLens() {
    walkCamera.aspect = aspect;
    const wide = walking==='first' && byId('walk-lens').value==='wide';
    // The existing room references were taken on the 13 mm equivalent lens.
    walkCamera.fov = wide
      ? roomFov(aspect,entryRoom?106:104,64,102)
      : roomFov(aspect,82,walking==='third' ? 66 : 54);
    walkCamera.updateProjectionMatrix();
  }

  function resize() {
    const { clientWidth: width, clientHeight: height } = viewport;
    if (!width || !height) return;
    aspect = width / height;
    renderer.setSize(width, height, false);
    orbitCamera.aspect = aspect;
    updateWalkLens();
    orbitCamera.updateProjectionMatrix();
    fitPlan();
    if (fitPreset && !walking && mode === 'orbit') positionCamera();
    invalidate();
  }

  function setView(newMode, area) {
    endPlacementDrag(false);
    if (walking) stopWalk();
    mode = newMode;
    activeArea = area;
    closeUp = false;
    fitPreset = mode === 'orbit';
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
  byId('entry-view').addEventListener('click',()=>setWorkspace('simulate',areas[0]));
  byId('detail-view').addEventListener('click', () => {
    if (!activeArea.detail || mode !== 'orbit') return;
    closeUp = !closeUp;
    fitPreset = true;
    updateInterface();
    positionCamera();
  });
  byId('reset-view').addEventListener('click', () => {
    fitPreset = !walking && mode === 'orbit';
    positionCamera();
  });

  function positionUpperCamera() {
    if (upperView==='plan') return;
    const {balconyDepth,house:{storeys:[floor]}} = upperConcept;
    const roof = upperRoofVisible();
    const frame = {...floor,footprint:[length+balconyDepth,width],height:roof ? floor.height+.08 : 1.35};
    if (upperView==='stack') {
      frame.level = level;
      frame.height += floor.level-level;
    }
    orbitCamera.fov = 43;
    orbitCamera.updateProjectionMatrix();
    const focused = upperView==='model' && !roof && interiorVisible()
      && interior.upperParts.some(part=>part.room===upperRoom?.id);
    const [x0,z0,x1,z1] = focused ? upperRoom.bounds
      : upperPresentation==='site' ? site.bounds : [-balconyDepth,0,length,width];
    frame.footprint = [x1-x0,z1-z0];
    if (focused) frame.height = 2.15;
    const direction = focused ? [-.67,.78,upperRoom.id==='worship'?-1:1]
      : upperPresentation==='facade' ? [-1,.12,.17]
      : upperPresentation==='site' ? [-.59,.83,siteFenceSide?-1:1] : undefined;
    const {position,target} = overviewFrame(frame,aspect,orbitCamera.fov,direction);
    position.x += x0;
    target.x += x0;
    position.z += z0;
    target.z += z0;
    orbit.enabled = true;
    plan.enabled = false;
    orbit.enableDamping = false;
    orbit.update();
    orbit.maxDistance = Math.max(43,position.distanceTo(target)*1.3);
    orbitCamera.position.copy(position);
    orbit.target.copy(target);
    orbit.update();
    orbit.enableDamping = true;
    invalidate();
  }

  function chooseUpperRoom(room) {
    upperRoom = room;
    upperPreview?.select(room);
    for (const [id,button] of upperZoneButtons) button.setAttribute('aria-current',String(id===(room?.id ?? 'upper-overview')));
    for (const region of byId('upper-plan').querySelectorAll('[data-upper-room]')) {
      region.setAttribute('aria-pressed',String(region.dataset.upperRoom===room?.id));
    }
    const result = byId('upper-room-summary');
    const title = document.createElement('strong');
    title.textContent = room?.name ?? 'Bố cục đề xuất';
    const description = document.createElement('p');
    description.textContent = (room ?? upperSource).note;
    result.replaceChildren(title,description);
    if (room) {
      const [x0,z0,x1,z1] = room.bounds;
      const size = document.createElement('p');
      size.textContent = 'Ước lượng: '+format(x1-x0)+' × '+format(z1-z0)+' m';
      result.append(size);
    }
    byId('view-caption').textContent = room?.name ?? (upperPresentation==='site'?(siteFenceSide?'Hàng rào bên trái':'Ngoại cảnh đề xuất')
      : upperPresentation==='facade'?'Mặt tiền đề xuất':upperView==='stack'?'Tầng trệt và tầng 2':'Toàn tầng 2');
    if (upperView==='model' && !upperRoofVisible() && interiorVisible()) {
      fitPreset = true;
      positionUpperCamera();
    }
    invalidate();
  }

  function setUpperView(next, presentation = 'house') {
    upperView = next;
    upperPresentation = next==='stack' ? presentation : 'house';
    if (next==='stack') history.replaceState(history.state,'',presentationLinks[upperPresentation]);
    else if (next==='plan') history.replaceState(history.state,'',upperPlanLink);
    else if (linkedPresentation() || location.hash===upperPlanLink) clearUpperLink();
    for (const button of byId('upper-views').querySelectorAll('button')) {
      button.setAttribute('aria-pressed',String(button.dataset.upperView===next));
    }
    byId('upper-plan').hidden = next!=='plan';
    byId('upper-roof-field').hidden = next==='plan';
    byId('site-controls').hidden = upperPresentation!=='site';
    byId('storey-title').textContent = upperPresentation==='site'?'Ngoại cảnh':'Tầng 2';
    byId('reset-view').hidden = next==='plan';
    byId('control-hint').textContent = next==='plan'?'Chọn một khu vực trên mặt bằng':'Kéo để xoay · Cuộn để thu phóng';
    fitPreset = true;
    mode = 'orbit';
    showLayers();
    positionUpperCamera();
    chooseUpperRoom(upperRoom);
  }

  function clearUpperLink() {
    history.replaceState(history.state,'',location.pathname+location.search);
  }

  function openUpperPlan() {
    upperView = 'plan';
    setWorkspace('upper');
  }

  function openBothFloors(presentation = 'house') {
    upperView = 'stack';
    upperPresentation = presentation;
    siteFenceSide = false;
    byId('site-fence-view').setAttribute('aria-pressed','false');
    byId('site-path-view').setAttribute('aria-pressed','true');
    if (presentation!=='house') {
      upperRoom = undefined;
      byId('upper-roof').checked = true;
    }
    setWorkspace('upper');
  }

  if (interior) {
    for (const field of document.querySelectorAll('[data-interior-field]')) field.hidden = false;
    for (const toggle of document.querySelectorAll('[data-interior-toggle]')) {
      toggle.addEventListener('change',()=>setInterior(toggle.checked));
    }
  }
  if (upperConcept) {
    const roofSwitch = byId('upper-roof');
    roofSwitch.addEventListener('change',()=>setUpperView(upperView,upperPresentation));
    byId('toggle-upper-roof').addEventListener('click',()=>{
      roofSwitch.checked = !roofSwitch.checked;
      setUpperView(upperView,upperPresentation);
    });
    byId('facade-view').addEventListener('click',()=>openBothFloors('facade'));
    byId('site-view').addEventListener('click',()=>openBothFloors('site'));
    byId('site-canopy').addEventListener('change',showLayers);
    byId('site-walk-entry').addEventListener('click',()=>setWorkspace('simulate',site.areas[0]));
    for (const [id,fence] of [['site-path-view',false],['site-fence-view',true]]) {
      byId(id).addEventListener('click',()=>{
        siteFenceSide = fence;
        byId('site-fence-view').setAttribute('aria-pressed',String(fence));
        byId('site-path-view').setAttribute('aria-pressed',String(!fence));
        fitPreset = true;
        positionUpperCamera();
        chooseUpperRoom(undefined);
      });
    }
    byId('walk-from-upper').addEventListener('click',()=>{
      setWorkspace('simulate',areas[0]);
      startAtStair();
    });
    byId('show-both-floors').addEventListener('click',()=>openBothFloors());
    byId('return-ground').addEventListener('click',()=>setWorkspace('explore'));
    window.addEventListener('hashchange',()=>{
      const presentation = linkedPresentation();
      if (presentation) openBothFloors(presentation);
      else if (location.hash===upperPlanLink) openUpperPlan();
      else if (interior && location.hash===interiorLink) openInterior();
    });
    const overview = upperConcept.house.overview;
    for (const area of [overview,...upperConcept.house.rooms]) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'zone';
      const indicator = document.createElement('span');
      indicator.className = 'number';
      indicator.textContent = area.number;
      button.append(indicator,document.createTextNode(area.name));
      button.addEventListener('click',()=>{
        chooseUpperRoom(area===overview?undefined:area);
        layout.finishSpaceSelection();
      });
      upperZoneButtons.set(area.id,button);
      byId('upper-zones').append(button);
    }
    renderUpperPlan();
    for (const button of byId('upper-views').querySelectorAll('button')) {
      button.addEventListener('click',()=>setUpperView(button.dataset.upperView));
    }
    byId('upper-source').addEventListener('click',()=>openSources(upperSource));
    byId('upper-export').addEventListener('click',()=>{
      const svg = new XMLSerializer().serializeToString(drawUpperFloor(furnishedUpper()));
      downloadFile('phong-house-phuong-an-tang-2.svg',svg,'image/svg+xml');
    });
  }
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
        fitPreset = false;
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
    byId('object-actions').hidden = byId('object-parts').hidden = true;
    byId('tool-result').textContent = tool === 'measure'
      ? 'Chọn hai điểm trên bề mặt. Giữ Shift để bắt đỉnh.' : 'Bấm vào một cấu kiện trong mô hình.';
    projectUI.refreshIssues();
    invalidate();
  }

  function showPart(part) {
    selected = part;
    showOutline(part.bounds);
    const result = byId('tool-result');
    const title = document.createElement('strong');
    title.textContent = part.name + ' · ' + part.id;
    const details = document.createElement('p');
    const meta = part.components
      ? [house.rooms.find(room=>room.id===part.room)?.name,part.materials.join(', '),part.states.map(state=>evidence[state]).join(', '),part.sources.join(', ')]
      : [kinds[part.kind],part.material,evidence[part.state],part.source];
    details.textContent = [dimensions(part).map(format).join(' × ')+' m (X / Y / Z)',...meta].join(' · ');
    result.replaceChildren(title,details);
    byId('object-actions').hidden = false;
    byId('object-photo').hidden = house.sample || !sourceArea(part);
    const breakdown = byId('object-parts');
    breakdown.hidden = !part.components;
    breakdown.open = false;
    if (part.components) {
      byId('object-parts-label').textContent = part.components.length + ' chi tiết cấu tạo';
      byId('object-part-list').replaceChildren(...part.components.map(item=>inspectButton(item.id+' · '+item.name,()=>showPart(item))));
    }
    byId('add-issue').hidden = false;
    byId('issue-form').hidden = true;
    projectUI.refreshIssues(part);
    invalidate();
  }

  function showOutline(bounds, valid = true) {
    outline.box.min.fromArray(bounds.slice(0,3));
    outline.box.max.fromArray(bounds.slice(3));
    outline.material.color.set(valid ? '#bd642d' : '#d1413b');
    outline.visible = true;
    invalidate();
  }

  function sourceArea(part) {
    const photos = part.sources ?? [part.source];
    return areas.find(area=>photos.includes(area.photo));
  }

  function focusSelected() {
    const center = outline.box.getCenter(new THREE.Vector3());
    const distance = Math.max(1.1,outline.box.getSize(new THREE.Vector3()).length()*1.16);
    setView('orbit',house.rooms.find(r=>r.id===selected.room) ?? areas[0]);
    fitPreset = false;
    orbit.target.copy(center);
    orbitCamera.position.copy(center).addScaledVector(new THREE.Vector3(-1,.58,.94).normalize(),distance);
    orbit.update();
  }

  function inspectButton(label, action) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.addEventListener('click',action);
    return button;
  }

  function inspectEntity(entity) {
    if (entity) { showPart(entity); focusSelected(); }
  }

  for (const assembly of house.assemblies.filter(a=>a.movable)) {
    byId('inspect-objects').append(inspectButton(assembly.name,()=>inspectEntity(assemblyEntity(house,effectiveParts,assembly.id))));
  }
  byId('focus-object').addEventListener('click',()=>{ if (selected) focusSelected(); });
  byId('object-photo').addEventListener('click',()=>{
    const area = selected && sourceArea(selected);
    if (area) openSources(area);
  });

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
    const axis = byId('section-axis').value;
    byId('section-position').hidden = !axis;
    byId('open-section-sheet').hidden = axis !== 'x' && axis !== 'z';
    if (mode === 'plan') setView('orbit',areas[0]);
    showLayers();
  });
  byId('section-position').addEventListener('input',showLayers);
  byId('open-section-sheet').addEventListener('click',()=>{
    projectUI.chooseDrawingSection(byId('section-axis').value, byId('section-position').valueAsNumber);
    setWorkspace('drawings');
  });
  byId('object-search').addEventListener('input',event=>{
    const query = searchable(event.target.value.trim());
    const matches = value=>searchable(value).includes(query);
    const grouped = query ? house.assemblies.filter(a=>matches(a.name) || matches(a.id)) : [];
    const parts = query ? effectiveParts.filter(p=>[p.name,p.id,kinds[p.kind]].some(matches)) : [];
    byId('object-results').replaceChildren(...[...grouped,...parts].slice(0,12).map(item=>
      inspectButton(item.id+' · '+item.name,()=>inspectEntity(item.bounds ? item : assemblyEntity(house,effectiveParts,item.id)))));
  });

  function spawn(area, viewpoint = walking) {
    updateColliders();
    walkStartAtStair = false;
    walkStart = area;
    if (site?.areas.includes(area)) {
      const [x,y,z] = area.point;
      feet = [x,z];
      footLevel = cameraLevel = y;
      activeArea = area;
      yaw = area.yaw;
      resetWalkPose();
      return;
    }
    const upstairs = upperConcept?.house.rooms.includes(area);
    const rooms = upstairs ? upperConcept.house.rooms : house.rooms;
    const floor = upstairs ? upperConcept.house.storeys[0].level : level;
    const eye = Number(byId('eye-height').value);
    const blockers = upstairs ? obstaclesFor(stairColliders,floor+eye,floor) : colliders;
    const viewRoom = area.id==='overview' && entryRoom ? entryRoom : area;
    const roomEye = viewpoint==='first' && viewRoom.eye && roomAt(rooms,viewRoom.eye[0],viewRoom.eye[2])===viewRoom;
    const point = roomEye ? viewRoom.eye : area.pin;
    const upperStair = upstairs && area.id==='stair-void';
    const origin = upperStair ? [upperConcept.stairExit[0],upperConcept.stairExit[2]]
      : point ? [point[0],point[2]] : entrancePoint;
    let safe;
    for (let ring=0; ring<=5 && !safe; ring++) {
      for (let i=0; i<8 && !safe; i++) {
        const x = origin[0]+Math.cos(i*Math.PI/4)*ring*.19;
        const z = origin[1]+Math.sin(i*Math.PI/4)*ring*.19;
        const supported = !upstairs || upperConcept.walkSurfaces.some(([x0,,z0,x1,top,z1])=>
          top>=floor && x>=x0 && z>=z0 && x<=x1 && z<=z1);
        if (supported && canStand(x,z,blockers,[length,width],.19,upstairs?-upperConcept.balconyDepth:0)) safe = [x,z];
      }
    }
    if (safe) { feet = safe; footLevel = cameraLevel = floor; }
    activeArea = area.pin && !upperStair ? area : roomAt(rooms,...feet) ?? area;
    const eyePitch = roomEye && viewRoom===entryRoom
      ? Math.atan2(viewRoom.look[1]-(floor+eye),Math.hypot(feet[0]-viewRoom.look[0],feet[1]-viewRoom.look[2]))
      : 0;
    yaw = upperStair ? 0 : roomEye ? Math.atan2(feet[0]-viewRoom.look[0],feet[1]-viewRoom.look[2]) : -Math.PI/2;
    resetWalkPose(eyePitch);
  }

  function resetWalkPose(startPitch = 0) {
    keys.clear();
    pitch = startPitch;
    viewYaw = yaw;
    viewPitch = pitch;
    walkVelocity.set(0,0);
    followDistance = 1;
    updateInterface(Boolean(walking));
    invalidate();
  }

  function startAtStair() {
    if (!walking || !upperConcept) return;
    const [x,y,z] = upperConcept.stairEntry;
    walkStartAtStair = true;
    feet = [x,z];
    footLevel = cameraLevel = y;
    activeArea = house.rooms.find(room=>room.id==='stair');
    yaw = 0;
    resetWalkPose();
  }

  function updateWalkButtons() {
    byId('walk-first').setAttribute('aria-pressed',String(walking==='first'));
    byId('walk-third').setAttribute('aria-pressed',String(walking==='third'));
    byId('walk-lens-field').hidden = walking!=='first';
    byId('walk-stair-controls').hidden = !walking || !upperConcept;
    byId('walk-site-controls').hidden = !walking || !site;
    byId('touch-walk').hidden = !walking;
    byId('scene-labels').hidden = Boolean(walking) || !layers.labels.checked || activeArea.id !== 'overview';
    avatar.visible = walking === 'third';
  }

  function stopWalk() {
    walking = null;
    keys.clear();
    walkVelocity.set(0,0);
    orbit.enabled = mode==='orbit';
    if (document.pointerLockElement === renderer.domElement) document.exitPointerLock();
    if (upperConcept) {
      byId('storey-title').textContent = storey.name;
      byId('project-state').lastChild.textContent = ' HIỆN TRẠNG';
      delete byId('walk-floor').dataset.deck;
    }
    updateWalkButtons();
    invalidate();
  }

  function walk(kind, area = activeArea) {
    if (!walking) {
      setView('orbit',area);
      spawn(area,kind);
    }
    walking = kind;
    ensureUpperPreview();
    updateWalkLens();
    orbit.enabled = plan.enabled = false;
    layers.walls.checked = layers.ceiling.checked = true;
    updateWalkButtons();
    updateInterface(true);
    showLayers();
  }
  byId('walk-first').addEventListener('click',()=>walk('first'));
  byId('walk-third').addEventListener('click',()=>walk('third'));
  byId('walk-stair-entry').addEventListener('click',startAtStair);
  if (site) {
    byId('walk-front-yard').addEventListener('click',()=>spawn(site.areas[0]));
    byId('walk-side-yard').addEventListener('click',()=>spawn(site.areas[1]));
  }
  byId('walk-lens').addEventListener('change',()=>{
    updateWalkLens();
    invalidate();
  });
  byId('eye-height').addEventListener('input',()=>{
    byId('eye-value').textContent = format(Number(byId('eye-height').value))+' m';
    updateColliders();
    invalidate();
  });
  byId('light-preset').addEventListener('change',showLayers);

  function updateColliders() {
    const movingPart = part=>{
      const state = doorByAssembly.get(part.assembly);
      return state?.angle ? {...part,bounds:rotateBoundsY(part.bounds,state.opening.swing.pivot,state.angle)} : part;
    };
    const parts = effectiveParts.map(movingPart);
    const useInterior = interiorVisible();
    const groundParts = useInterior ? [...parts,...interior.groundParts] : parts;
    colliders = obstaclesFor(groundParts,level+Number(byId('eye-height').value),level);
    const upperParts = upperConcept?.house.components ?? [];
    const both = [...groundParts,...upperParts.filter(part=>part.layer!=='Facade leaves' && !(useInterior && part.layer==='Furniture')).map(movingPart),
      ...(useInterior?interior.upperParts:[]),...(site?.parts ?? [])];
    stairColliders = both.filter(p=>['wall','door','window','stair','furniture'].includes(p.kind));
    cameraObstacles = both.filter(p=>['wall','door','window','stair','furniture','ceiling','roof'].includes(p.kind)
      && !(upperConcept && isStairBayCeiling(p)));
  }

  const yAxis = new THREE.Vector3(0,1,0);
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  function setDoorTransform(state) {
    const {assembly,pivot} = state.opening.swing;
    if (state.deck==='upper') upperPreview?.setDoorAngle(state.opening.swing,state.angle);
    else {
      const anchor = new THREE.Vector3(...pivot);
      const rotated = anchor.clone().applyAxisAngle(yAxis,state.angle);
      for (const group of chunks.values()) {
        for (const mesh of group.children) {
          if (mesh.userData.assembly!==assembly) continue;
          mesh.rotation.y = state.angle;
          mesh.position.copy(anchor).sub(rotated);
        }
      }
    }
    sun.shadow.needsUpdate = true;
    updateColliders();
    invalidate();
  }
  for (const state of doorStates) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.doorDeck = state.deck;
    button.hidden = state.deck!==walkDeck;
    const label = state.opening.name.charAt(0).toLowerCase()+state.opening.name.slice(1);
    const changeLabel = () => { button.textContent = (state.closed ? 'Mở ' : 'Đóng ') + label; };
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
      const end = state.closed ? state.opening.swing.closedAngle : state.opening.swing.openAngle ?? 0;
      if (reducedMotion.matches) {
        state.angle = end;
        state.motion = null;
        setDoorTransform(state);
      } else {
        state.motion = {from:state.angle,end,start:performance.now()};
        invalidate();
      }
      message.textContent = (state.closed ? 'Đóng ' : 'Mở ') + label + ' theo trục ước lượng.';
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
  function animateWalk(delta) {
    if (!needsRender && !keys.size && walkVelocity.lengthSq()<.0004) return;
    const forward = Number(keys.has('KeyW') || keys.has('ArrowUp')) - Number(keys.has('KeyS') || keys.has('ArrowDown'));
    const strafe = Number(keys.has('KeyD') || keys.has('ArrowRight')) - Number(keys.has('KeyA') || keys.has('ArrowLeft'));
    const immediate = reducedMotion.matches;
    const ease = immediate ? 1 : 1-Math.exp(-delta*18);
    viewYaw += (yaw-viewYaw)*ease;
    viewPitch += (pitch-viewPitch)*ease;
    const direction = new THREE.Vector3(-Math.sin(viewYaw),0,-Math.cos(viewYaw));
    const running = keys.has('ShiftLeft') || keys.has('ShiftRight');
    const speed = (running?2.45:1.43) / Math.max(1,Math.hypot(forward,strafe));
    const desired = new THREE.Vector2(direction.x*forward-direction.z*strafe,direction.z*forward+direction.x*strafe).multiplyScalar(speed);
    walkVelocity.lerp(desired,immediate?1:1-Math.exp(-delta*14));
    if (walkVelocity.lengthSq()<.0004) walkVelocity.set(0,0);
    const previous = feet;
    const eye = Number(byId('eye-height').value);
    if (walkVelocity.lengthSq()) {
      const dx = walkVelocity.x*delta, dz = walkVelocity.y*delta;
      if (upperConcept) {
        const [x,y,z] = moveOnStairs([feet[0],footLevel,feet[1]],dx,dz,walkSurfaces,stairColliders,eye);
        feet = [x,z];
        footLevel = y;
      } else feet = moveOnFloor(feet,dx,dz,colliders,[length,width]);
    }
    const moved = Math.hypot(feet[0]-previous[0],feet[1]-previous[1]);
    const outdoorArea = updateWalkDeck();
    if (moved>0) {
      const rooms = walkDeck==='upper' ? upperConcept.house.rooms : house.rooms;
      const room = walkDeck==='stairs' ? house.rooms.find(item=>item.id==='stair') : roomAt(rooms,...feet) ?? outdoorArea;
      if (room && room!==activeArea) {
        activeArea = room;
        updateInterface(true);
      }
    }
    cameraLevel = immediate ? footLevel : cameraLevel+(footLevel-cameraLevel)*ease;
    if (forward || strafe || walkVelocity.lengthSq() || Math.abs(yaw-viewYaw)+Math.abs(pitch-viewPitch)>.001
      || Math.abs(footLevel-cameraLevel)>.002) invalidate();
    if (!needsRender) return;
    const target = new THREE.Vector3(feet[0],cameraLevel+eye,feet[1]);
    walkCamera.position.copy(target);
    if (walking === 'third') {
      avatar.position.set(feet[0],cameraLevel,feet[1]);
      avatar.rotation.y = moved>.0005 ? Math.atan2(previous[0]-feet[0],previous[1]-feet[1]) : viewYaw;
      avatar.scale.setScalar(eye/1.65);
      const desiredCamera = target.clone().addScaledVector(direction,-1.75);
      desiredCamera.x -= direction.z*.34;
      desiredCamera.z += direction.x*.34;
      desiredCamera.y += .33 - .56 * Math.sin(viewPitch);
      const available = cameraTravel(target.toArray(),desiredCamera.toArray(),cameraObstacles);
      followDistance = available<followDistance || immediate ? available
        : followDistance+(available-followDistance)*(1-Math.exp(-delta*10));
      if (available-followDistance>.005) invalidate();
      walkCamera.position.lerp(desiredCamera,followDistance);
      const aim = target.clone().addScaledVector(direction,.68);
      aim.y += .54*Math.tan(viewPitch)-.72*followDistance;
      walkCamera.lookAt(aim);
      avatar.visible = followDistance>.20;
      if (animateAvatar(delta,moved>.0005?(running?'run':'walk'):'idle',immediate)) invalidate();
    } else {
      direction.y = Math.tan(viewPitch);
      walkCamera.lookAt(target.add(direction));
    }
    const viewBox = byId('minimap').querySelector('svg')?.viewBox.baseVal;
    if (viewBox) {
      minimapMarker.style.left = (feet[0]-viewBox.x)/viewBox.width*100+'%';
      minimapMarker.style.top = (feet[1]-viewBox.y)/viewBox.height*100+'%';
    }
    minimapMarker.style.rotate = (-viewYaw)+'rad';
  }

  function updateWalkDeck() {
    if (!upperConcept) return;
    const floor = upperConcept.house.storeys[0].level;
    const next = footLevel>=floor-.001?'upper':footLevel>level+.001?'stairs':'ground';
    const outdoorArea = next==='ground' && site ? roomAt(site.areas,...feet) : undefined;
    const outdoors = Boolean(outdoorArea);
    const changedMap = (walkDeck==='upper')!==(next==='upper') || walkMapOutdoor!==outdoors;
    walkDeck = next;
    walkMapOutdoor = outdoors;
    if (changedMap) renderMinimap();
    const label = byId('walk-floor');
    if (label.dataset.deck!==next) {
      label.dataset.deck = next;
      for (const button of byId('door-controls').children) button.hidden = button.dataset.doorDeck!==next;
      byId('door-status').hidden = true;
      label.textContent = next==='upper'?'Tầng 2 · Phương án sơ bộ'
        : next==='stairs'?'Đang trên cầu thang':interiorVisible()?'Tầng trệt · Nội thất đề xuất':'Tầng trệt · Hiện trạng';
      byId('storey-title').textContent = next==='upper'?'Tầng 2':next==='stairs'?'Cầu thang':storey.name;
      byId('project-state').lastChild.textContent = next==='ground'?' HIỆN TRẠNG':' PHƯƠNG ÁN SƠ BỘ';
    }
    label.dataset.height = String(footLevel);
    return outdoorArea;
  }

  function viewportRay(event, camera) {
    const bounds = viewport.getBoundingClientRect();
    pointer.set(2*(event.clientX-bounds.left)/bounds.width-1,1-2*(event.clientY-bounds.top)/bounds.height);
    camera.updateMatrixWorld();
    scene.updateMatrixWorld();
    raycaster.setFromCamera(pointer,camera);
  }

  function assemblyTransform(id, offset, angle) {
    const pivot = entityPivots.get(id);
    const shift = new THREE.Vector3(...offset);
    if (pivot && angle) {
      const anchor = new THREE.Vector3(...pivot);
      shift.add(anchor.clone().sub(anchor.applyAxisAngle(yAxis,angle)));
    }
    for (const group of chunks.values()) {
      for (const mesh of group.children) {
        if (mesh.userData.assembly!==id) continue;
        mesh.rotation.y = angle;
        mesh.position.copy(shift);
      }
    }
    sun.shadow.needsUpdate = true;
    invalidate();
  }

  const dragPlane = new THREE.Plane(yAxis,-level);
  const dragPointWorld = new THREE.Vector3();
  function endPlacementDrag(commit) {
    if (!placementDrag) return;
    const drag = placementDrag;
    placementDrag = undefined;
    if (renderer.domElement.hasPointerCapture(drag.pointer)) renderer.domElement.releasePointerCapture(drag.pointer);
    renderer.domElement.classList.remove('placing');
    plan.enabled = mode==='plan';
    assemblyTransform(drag.id,drag.offset,drag.angle);
    if (commit && drag.valid && drag.next?.some((v,i)=>v!==drag.offset[i])) {
      if (projectUI.applyPlacement(drag.next,drag.angle)) return;
    }
    const entity = assemblyEntity(house,effectiveParts,drag.id);
    showOutline(entity.bounds);
  }

  renderer.domElement.addEventListener('pointerdown',event=>{
    if (workspace!=='renovate' || mode!=='plan' || !event.isPrimary || event.button!==0) return;
    const settings = projectUI.placementSettings();
    if (!settings.drag) return;
    viewportRay(event,planCamera);
    const cabinetMeshes = [...chunks.values()].filter(group=>group.visible)
      .flatMap(group=>group.children.filter(mesh=>mesh.userData.assembly===settings.id));
    if (!raycaster.intersectObjects(cabinetMeshes,false).some(hit=>renderer.clippingPlanes.every(p=>p.distanceToPoint(hit.point)>=-.0001))
      || !raycaster.ray.intersectPlane(dragPlane,dragPointWorld)) return;
    event.stopImmediatePropagation();
    event.preventDefault();
    pointerStart = undefined;
    plan.enabled = false;
    renderer.domElement.setPointerCapture(event.pointerId);
    renderer.domElement.classList.add('placing');
    placementDrag = {...settings, pointer:event.pointerId, start:dragPointWorld.clone(),valid:true};
  },true);

  renderer.domElement.addEventListener('pointermove',event=>{
    const drag = placementDrag;
    if (!drag || drag.pointer!==event.pointerId) return;
    viewportRay(event,planCamera);
    if (!raycaster.ray.intersectPlane(dragPlane,dragPointWorld)) return;
    const resolution = drag.snap ? 20 : 1000;
    const round = value=>Math.round(value*resolution)/resolution;
    const next = [round(drag.offset[0]+dragPointWorld.x-drag.start.x),0,round(drag.offset[2]+dragPointWorld.z-drag.start.z)];
    if (drag.next?.every((value,i)=>value===next[i])) return;
    drag.next = next;
    const proposed = {offsets:{...drag.scenario.offsets,[drag.id]:next},rotations:drag.scenario.rotations};
    const entity = assemblyEntity(house,renovationParts(house,proposed),drag.id);
    try {
      validatePlacement(house,drag.id,next,drag.angle,drag.scenario);
      drag.valid = true;
      assemblyTransform(drag.id,next,drag.angle);
      projectUI.placementMessage('X '+format(next[0])+' m, Z '+format(next[2])+' m · Thả để lưu.');
    } catch (error) {
      drag.valid = false;
      projectUI.placementMessage(error.message+' Thả để hủy thao tác.');
    }
    showOutline(entity.bounds,drag.valid);
  });
  renderer.domElement.addEventListener('lostpointercapture',()=>endPlacementDrag(false));
  window.addEventListener('keydown',event=>{ if (event.key==='Escape') endPlacementDrag(false); });

  renderer.domElement.addEventListener('pointerdown', (event) => {
    pointerStart = event.isPrimary && event.button === 0 ? [event.clientX, event.clientY] : undefined;
    if (walking && pointerStart) {
      dragPoint = pointerStart;
      renderer.domElement.setPointerCapture(event.pointerId);
    }
  });
  renderer.domElement.addEventListener('pointercancel', () => { pointerStart = dragPoint = undefined; endPlacementDrag(false); });
  renderer.domElement.addEventListener('pointerup', (event) => {
    if (placementDrag?.pointer===event.pointerId) { endPlacementDrag(true); return; }
    const start = pointerStart;
    pointerStart = dragPoint = undefined;
    if (walking || !start || !event.isPrimary
      || Math.hypot(event.clientX - start[0], event.clientY - start[1]) > 5) return;
    const activeCamera = mode === 'plan' ? planCamera : orbitCamera;
    viewportRay(event,activeCamera);
    if (workspace==='upper') {
      if (upperRoofVisible()) return;
      const hit = raycaster.intersectObject(upperPreview.model.children[0],true)[0];
      const part = hit?.object.userData.component;
      const room = part && (part.id.startsWith('floor-')
        ? roomAt(upperConcept.house.rooms,hit.point.x,hit.point.z)
        : upperConcept.house.rooms.find(area=>area.id===part.room));
      if (room) chooseUpperRoom(room);
      return;
    }
    if (workspace === 'inspect') {
      const visible = [...chunks.values()].filter(group=>group.visible);
      const hit = raycaster.intersectObjects(visible,true).find(item=>renderer.clippingPlanes.every(plane=>plane.distanceToPoint(item.point)>=-.0001));
      if (hit && tool === 'measure') measurementPoint(hit,event.shiftKey);
      else if (hit) {
        const range = hit.object.userData.ranges?.find(item=>hit.faceIndex<item.end);
        if (range) showPart(assemblyEntity(house,effectiveParts,range.part.assembly)
          ?? effectiveParts.find(p=>p.id===range.part.id) ?? range.part);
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
    const onRoom = room=>{
      if (walking) spawn(room); else { setView('orbit',room); walk('first'); }
    };
    const map = walkDeck==='upper' && upperConcept ? drawUpperFloor(furnishedUpper(),onRoom)
      : drawFloor(house,effectiveParts,{onRoom,site:walkMapOutdoor?site:undefined});
    byId('minimap').replaceChildren(map,minimapMarker);
  }
  const projectUI = wireWorkspace(house,{
    selected:()=>selected,
    parts:()=>effectiveParts,
    showPlacementPlan() {
      setView('plan',areas[0]);
      const {id} = projectUI.placementSettings();
      const entity = assemblyEntity(house,effectiveParts,id);
      if (entity) showOutline(entity.bounds);
    },
    scenario(scenario) {
      effectiveParts = renovationParts(house,scenario);
      for (const assembly of house.assemblies.filter(a=>a.movable)) {
        assemblyTransform(assembly.id,scenario?.offsets[assembly.id] ?? [0,0,0],scenario?.rotations?.[assembly.id] ?? 0);
      }
      if (workspace==='renovate') outline.visible = false;
      for (const state of doorStates) setDoorTransform(state);
      showLayers();
      renderMinimap();
    },
    view:()=>workspace!=='upper' && mode==='orbit' && !walking ? {position:orbitCamera.position.toArray(),target:orbit.target.toArray(),fov:orbitCamera.fov} : null,
    restoreView(view) {
      setWorkspace('explore');
      setView('orbit',areas[0]);
      fitPreset = false;
      orbitCamera.position.fromArray(view.position);
      orbit.target.fromArray(view.target);
      orbitCamera.fov = view.fov;
      orbitCamera.updateProjectionMatrix();
      orbit.update();
    },
    async exportGLB() {
      const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js');
      const isUpper = workspace==='upper';
      const isSite = isUpper && upperPresentation==='site';
      const source = isUpper ? createModel(furnishedUpper().house) : createModel(house,effectiveParts);
      if (interiorVisible() && (!isUpper || isSite)) source.add(createModel(interior.model,interior.groundParts));
      if (isSite) {
        const visibleSiteParts = byId('site-canopy').checked ? site.parts : site.parts.filter(part=>part.layer!=='Canopy');
        source.add(createModel(house,effectiveParts.filter(part=>!isStairBayCeiling(part))),
          createModel(site.model,visibleSiteParts),
          createModel({...house,materials:{...house.materials,...facadeMaterials}},groundFacade(house)));
      }
      const resources = new Set();
      source.traverse(object=>{ if (object.isMesh) { resources.add(object.geometry); resources.add(object.material); } });
      try {
        const data = await new GLTFExporter().parseAsync(source,{binary:true,trs:true});
        downloadFile(isSite?'phong-house-ngoai-canh.glb':isUpper?'phong-house-phuong-an-tang-2.glb':'phong-house.glb',
          data,'model/gltf-binary');
      } finally { for (const resource of resources) resource.dispose(); }
    },
    async exportPNG() {
      if (workspace==='drawings') throw new Error('Dùng xuất SVG hoặc In / PDF trong Bản vẽ.');
      if (workspace==='upper' && upperView==='plan') throw new Error('Dùng Xuất mặt bằng SVG để lưu tờ tầng 2.');
      renderer.render(scene,walking?walkCamera:mode==='plan'?planCamera:orbitCamera);
      const output = await new Promise(resolve=>renderer.domElement.toBlob(resolve,'image/png'));
      if (!output) throw new Error('Không tạo được ảnh.');
      downloadFile('phong-house.png',output,'image/png');
    },
  });

  function setWorkspace(next, simulationStart = activeArea) {
    endPlacementDrag(false);
    const walkingAway = walking && (upperConcept?.house.rooms.includes(activeArea) || site?.areas.includes(activeArea));
    if (walking) stopWalk();
    const wasRenovating = workspace === 'renovate';
    const wasUpper = workspace === 'upper';
    workspace = next;
    if (next!=='explore' && location.hash===interiorLink) clearUpperLink();
    if (wasRenovating && next!=='renovate') projectUI.restoreBaseline();
    clearTool();
    for (const button of byId('workspace-tabs').querySelectorAll('button')) {
      const active = button.dataset.workspace===next;
      button.setAttribute('aria-pressed',String(active));
      if (active) layout.setWorkspace(next, button.textContent.trim());
      if (button.dataset.workspace!=='explore') byId(button.dataset.workspace+'-panel').hidden = !active;
    }
    byId('drawing-stage').hidden = next!=='drawings';
    const upper = next==='upper';
    byId('workspace-layout').classList.toggle('upper-mode',upper);
    byId('upper-views').hidden = byId('upper-zones').hidden = !upper;
    byId('return-ground').hidden = !upper;
    byId('ground-views').hidden = byId('ground-estimates').hidden = upper;
    byId('storey-title').textContent = upper ? 'Tầng 2' : storey.name;
    byId('project-state').lastChild.textContent = upper ? ' PHƯƠNG ÁN SƠ BỘ'
      : house.sample ? ' DỮ LIỆU MINH HỌA' : ' HIỆN TRẠNG';
    const stage = viewport.parentElement;
    stage.classList.toggle('drawing-mode',next==='drawings');
    if (upper) {
      ensureUpperPreview();
      renderUpperPlan();
      byId('entry-view').hidden = true;
      byId('plan-dimensions').setAttribute('hidden','');
      byId('space-count').textContent = 'Tầng 2 · '+format(upperConcept.house.rooms.length)+' khu vực';
      byId('inspector-context').textContent = 'Bố trí theo bản vẽ lầu 2 mới';
      setUpperView(upperView,upperPresentation);
      return;
    }
    if (wasUpper || walkingAway) {
      if (linkedPresentation() || location.hash===upperPlanLink) clearUpperLink();
      byId('reset-view').hidden = false;
      byId('upper-plan').hidden = true;
      filterSpaces();
      setView('orbit',areas[0]);
    }
    if (next==='drawings') projectUI.refreshDrawing();
    if (next==='renovate') projectUI.enterRenovation();
    if (next==='simulate') { renderMinimap(); walk('first',simulationStart); }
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
  if (upperConcept && linkedPresentation()) openBothFloors(linkedPresentation());
  if (upperConcept && location.hash===upperPlanLink) openUpperPlan();
  if (interior && location.hash===interiorLink) openInterior();
  status.hidden = true;
  function renderFrame(time) {
    frameId = 0;
    if (document.hidden) return;
    const stepTimeLimit = walking ? .22 : .05;
    const delta = lastFrame ? Math.min((time-lastFrame)/1000,stepTimeLimit) : 0;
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
    if (walking) animateWalk(delta);
    else (mode === 'plan' ? plan : orbit).update();
    if (!needsRender) return;
    needsRender = false;
    if (workspace==='drawings' || workspace==='upper' && upperView==='plan') return;
    renderer.render(scene, camera);
    showPlanDimensions();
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
