import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const modelUrl = new URL('./model/tang-tret-co-tran.glb', import.meta.url);
const photoUrl = (name) => new URL('./assets/home/' + name, import.meta.url);
const sectionHeight = 1.48;

const areas = [
  { id: 'overview', name: 'Toàn cảnh', number: '⌂', photo: 'ban-ve-so-bo.jpg',
    note: 'Trần 3,2 m, hành lang khoảng 1,03 m, bề dày tường và ô cửa là ước lượng. Khu vệ sinh ngoài chưa có hình và số đo.',
    caption: 'Tầng 1 trên bản vẽ là tầng trệt hiện trạng. Các khoang dọc nhà ghi 5 m, 2 m, 4 m và 4 m.' },
  { id: 'living', name: 'Phòng khách', number: '1', photo: 'phong-khach.jpg',
    eye: [.55, 1.56, 2.75], look: [5.1, 1.54, 2.64], fov: 55, pin: [2.7, .08, 2.45],
    detail: { label: 'Cận cảnh tủ phòng khách', eye: [3.11, 1.28, 2.67], look: [4.64, .65, 1.93], fov: 50 },
    note: 'Kích thước cửa, hốc tường và đồ gỗ được ước lượng. Tranh treo được thể hiện minh họa. Khoang 5 m lấy từ bản vẽ tay.',
    caption: 'Từ đầu phòng nhìn vào vách giật cấp. Lối đi và cửa sổ có song nằm bên phải.' },
  { id: 'stair', name: 'Vách & cầu thang', number: '2', photo: 'cau-thang.jpg',
    eye: [2.20, 1.64, 2.87], look: [5.06, 1.52, 2.19], pin: [5.88, .15, 2.4],
    detail: { label: 'Cận cảnh vách giật cấp', eye: [2.25, 1.66, 2.03], look: [4.98, 1.59, 1.96], fov: 60 },
    note: 'Kích thước vách, hốc và đường giật cấp được ước lượng theo ảnh. Số bậc, chiếu nghỉ, hướng vế trên và cao độ thang chưa được đo.',
    caption: 'Ảnh cận khoang thang cho thấy một phần bậc sau vách. Xem thêm ảnh phòng khách để đối chiếu mặt ốp phía trước.' },
  { id: 'hall', name: 'Hành lang', number: '3', photo: 'hanh-lang.jpg',
    eye: [5.14, 1.50, 4.71], look: [12.0, 1.42, 4.68], pin: [9.55, .07, 4.70],
    detail: { label: 'Cận cảnh ô lấy sáng', eye: [7.23, 1.44, 4.33], look: [8.03, 1.43, 5.27], fov: 62 },
    note: 'Lối đi khoảng 1,03 m. Cao độ ô thông 2,23 m, kích thước và vị trí ô lấy sáng bên phải là ước lượng.',
    caption: 'Nhìn từ cạnh vách gỗ qua ô thông. Cửa phòng ngủ ở bên trái và ô lấy sáng ở bên phải.' },
  { id: 'bedroom', name: 'Phòng ngủ', number: '4', photo: 'ngu-1.jpg',
    eye: [7.81, 1.48, 4.57], look: [8.86, 1.34, 1.36], pin: [9.0, .08, 1.97],
    detail: { label: 'Cận cảnh cửa phòng', eye: [8.45, 1.45, 3.06], look: [7.47, 1.05, 3.82], fov: 63 },
    note: 'Chiều dài khoang 4 m lấy từ bản vẽ tay. Bề rộng phòng, vị trí và kích thước khung cửa là ước lượng.',
    caption: 'Ảnh qua cửa phòng ngủ nhìn vào phòng trống, chân tường ốp gạch xám và trần gân.' },
  { id: 'kitchen', name: 'Bếp', number: '5', photo: 'bep.jpg',
    eye: [11.19, 1.56, 4.10], look: [13.65, 1.38, 1.84], fov: 74, pin: [13.18, .08, 2.46],
    detail: { label: 'Cận cảnh đầu chờ trong bếp', eye: [13.26, 1.28, 2.25], look: [14.73, .35, 1.14], fov: 51 },
    note: 'Ảnh cho thấy ô sáng và cửa kim loại trên hai mặt tường liền kề. Cách gán tường trái và tường hậu, kích thước cửa, tủ và vị trí đầu chờ ống là ước lượng.',
    caption: 'Ô sáng ngang cạnh tủ treo và cửa kim loại xám nằm trên hai mặt tường gặp nhau ở góc.' },
];

const byId = (id) => document.getElementById(id);
const viewport = byId('viewport');
const status = byId('stage-status');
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

const zoneButtons = new Map();
const photoButtons = new Map();
const pins = new Map();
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
  byId('mode-3d').setAttribute('aria-pressed', String(mode === 'orbit'));
  byId('mode-plan').setAttribute('aria-pressed', String(mode === 'plan'));
  byId('view-caption').textContent = activeArea.id === 'overview' ? 'Toàn cảnh tầng trệt' : activeArea.name;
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
    const byMaterial = new Map();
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
      if (!byMaterial.has(material)) byMaterial.set(material, []);
      byMaterial.get(material).push(geometry);
    });
    for (const [material, geometries] of byMaterial) {
      const mesh = new THREE.Mesh(mergeGeometries(geometries), material);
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
  sun.target.position.set(7.5, 0, 2.7);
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
  shadow.position.set(7.5, -.201, 2.7);
  shadow.receiveShadow = true;
  scene.add(shadow);

  const model = await new GLTFLoader().loadAsync(modelUrl.href);
  const { batches: chunks, planCuts } = batchModel(model.scene);
  for (const group of chunks.values()) scene.add(group);
  for (const cut of planCuts.values()) scene.add(cut);
  const planClipping = [new THREE.Plane(new THREE.Vector3(0, -1, 0), sectionHeight)];
  const projected = new THREE.Vector3();
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let pointerStart;
  let aspect = 1;
  let needsRender = true;

  function invalidate() {
    needsRender = true;
  }
  orbit.addEventListener('change', invalidate);
  plan.addEventListener('change', invalidate);

  function showLayers() {
    const inPlan = mode === 'plan';
    const inside = activeArea.id !== 'overview' && !inPlan;
    for (const [name, group] of chunks) {
      if (name === 'Ceiling') group.visible = !inPlan && layers.ceiling.checked;
      if (name === 'Right wall' || name === 'Front wall') group.visible = layers.walls.checked;
      if (name === 'Stair facade') group.visible = layers.stair.checked;
      const cut = planCuts.get(name);
      if (cut) cut.visible = inPlan && group.visible;
    }
    renderer.clippingPlanes = inPlan ? planClipping : [];
    sun.castShadow = !inPlan;
    shadow.visible = !inPlan;
    for (const light of roomLights) light.visible = inside;
    sun.intensity = inside ? .8 : 2.0;
    byId('scene-labels').hidden = !layers.labels.checked || inside;
    // Only update the static shadow map when the visible geometry changes.
    sun.shadow.needsUpdate = true;
    invalidate();
  }

  function fitPlan() {
    const halfHeight = Math.max(3.65, 8.6 / aspect);
    planCamera.left = -halfHeight * aspect;
    planCamera.right = halfHeight * aspect;
    planCamera.top = halfHeight;
    planCamera.bottom = -halfHeight;
    planCamera.updateProjectionMatrix();
  }

  function positionCamera() {
    if (mode === 'plan') {
      orbit.enabled = false;
      plan.enabled = true;
      planCamera.position.set(7.5, 24, 2.7);
      plan.target.set(7.5, 0, 2.7);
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
      const scale = Math.max(1, 1.29 / aspect);
      orbitCamera.position.set(7.5 - 8.1 * scale, 10.6 * scale, 2.7 + 13.8 * scale);
      orbit.target.set(7.5, .65, 2.7);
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
    orbitCamera.updateProjectionMatrix();
    fitPlan();
    invalidate();
  }

  function setView(newMode, area) {
    mode = newMode;
    activeArea = area;
    closeUp = false;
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

  for (const area of areas) {
    zoneButtons.get(area.id).addEventListener('click', () => setView('orbit', area));
  }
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
  byId('reset-view').addEventListener('click', positionCamera);

  renderer.domElement.addEventListener('pointerdown', (event) => {
    pointerStart = event.isPrimary && event.button === 0 ? [event.clientX, event.clientY] : undefined;
  });
  renderer.domElement.addEventListener('pointercancel', () => { pointerStart = undefined; });
  renderer.domElement.addEventListener('pointerup', (event) => {
    const start = pointerStart;
    pointerStart = undefined;
    if (!start || !event.isPrimary || (activeArea.id !== 'overview')
      || Math.hypot(event.clientX - start[0], event.clientY - start[1]) > 5) return;
    const bounds = viewport.getBoundingClientRect();
    pointer.set(2 * (event.clientX - bounds.left) / bounds.width - 1,
      1 - 2 * (event.clientY - bounds.top) / bounds.height);
    raycaster.setFromCamera(pointer, mode === 'plan' ? planCamera : orbitCamera);
    const floor = chunks.get('Floor');
    const hit = raycaster.intersectObject(floor, true)[0];
    if (!hit) return;
    const { x, z } = hit.point;
    const area = x < 5 ? areas[1] : x >= 11 ? areas[5] : z > 4.13 ? areas[3] : x < 7 ? areas[2] : areas[4];
    setView('orbit', area);
  });

  sun.shadow.autoUpdate = false;
  resize();
  new ResizeObserver(resize).observe(viewport);
  setView('orbit', areas[0]);
  status.hidden = true;
  renderer.setAnimationLoop(() => {
    const camera = mode === 'plan' ? planCamera : orbitCamera;
    const controls = mode === 'plan' ? plan : orbit;
    controls.update();
    if (!needsRender) return;
    needsRender = false;
    renderer.render(scene, camera);
    if (byId('scene-labels').hidden) return;
    const width = viewport.clientWidth;
    const height = viewport.clientHeight;
    for (const { element, position } of pins.values()) {
      projected.copy(position).project(camera);
      element.hidden = projected.z > 1 || Math.abs(projected.x) > .95 || Math.abs(projected.y) > .87;
      element.style.transform = 'translate(-50%, -50%) translate('
        + ((projected.x + 1) * width / 2) + 'px, ' + ((1 - projected.y) * height / 2) + 'px)';
    }
  });
}

updateInterface();
initializeViewer().catch((error) => {
  console.error(error);
  status.textContent = 'Không mở được mô hình 3D. Hãy mở trang qua máy chủ HTTP trên trình duyệt hỗ trợ WebGL 2.';
});
