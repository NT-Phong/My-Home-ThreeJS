// Metric, Y-up house data. Keep this module usable from both the browser and tests.
export const evidence = Object.freeze({
  measured: 'Đã đo', documented: 'Theo bản vẽ', estimated: 'Ước lượng',
  proposed: 'Đề xuất', unknown: 'Chưa xác định',
});
export const kinds = Object.freeze({
  wall: 'Tường / vách', door: 'Cửa đi', window: 'Cửa sổ', slab: 'Sàn',
  ceiling: 'Trần', stair: 'Cầu thang', furniture: 'Nội thất', electrical: 'Thiết bị điện',
  lighting: 'Đèn', plumbing: 'Đầu chờ nước', roof: 'Mái',
});
const tuple = (value, length) => Array.isArray(value) && value.length === length && value.every(Number.isFinite);
const sourceId = (x) => typeof x === 'string' && /^[\w.-]+$/.test(x);

export function validateHouse(house) {
  if (house?.schemaVersion !== 1 || house.units !== 'm' || house.coordinates?.up !== '+Y') {
    throw new Error('Dữ liệu nhà cần schemaVersion 1, đơn vị m và trục +Y.');
  }
  const unique = (list, name) => {
    if (!Array.isArray(list)) throw new Error('Thiếu danh mục ' + name);
    const ids = new Set();
    for (const item of list) {
      if (!sourceId(item?.id) || ids.has(item.id)) throw new Error('ID rỗng hoặc trùng trong ' + name);
      ids.add(item.id);
    }
    return ids;
  };
  const floors = unique(house.storeys, 'tầng');
  const rooms = unique(house.rooms, 'phòng');
  const sources = unique(house.sources, 'tư liệu');
  const assemblies = unique(house.assemblies, 'cụm cấu kiện');
  unique(house.components, 'cấu kiện');
  unique(house.openings, 'ô cửa');
  if (!floors.size || !house.overview || !house.layers || !house.materials) throw new Error('Thiếu dữ liệu mô hình.');
  for (const floor of house.storeys) {
    if (!tuple(floor.footprint, 2) || floor.footprint.some(n => n <= 0)
      || !Number.isFinite(floor.level) || !(floor.height > 0)) throw new Error('Cao độ hoặc kích thước tầng không hợp lệ.');
  }
  for (const room of house.rooms) {
    if (!tuple(room.bounds, 4) || room.bounds[2] <= room.bounds[0] || room.bounds[3] <= room.bounds[1]
      || !tuple(room.pin, 3) || !tuple(room.eye, 3) || !tuple(room.look, 3) || !Object.hasOwn(evidence, room.state)) {
      throw new Error('Phòng không hợp lệ: ' + room.id);
    }
  }
  for (const material of Object.values(house.materials)) {
    if (!/^#[a-fA-F0-9]{6}$/.test(material.color) || !Number.isFinite(material.roughness)
      || material.roughness < 0 || material.roughness > 1 || !Number.isFinite(material.opacity)
      || material.opacity < 0 || material.opacity > 1) throw new Error('Vật liệu không hợp lệ.');
  }
  for (const c of house.components) {
    if (!tuple(c.bounds, 6) || c.bounds.slice(0, 3).some((value, i) => value >= c.bounds[i + 3])
      || !Object.hasOwn(kinds, c.kind) || !Object.hasOwn(evidence, c.state)
      || !Object.hasOwn(house.layers, c.layer) || !Object.hasOwn(house.materials, c.material)
      || !floors.has(c.storey) || !rooms.has(c.room) || !sources.has(c.source)
      || (c.assembly !== null && !assemblies.has(c.assembly))
      || !['box', 'cylinder', 'cylinder_x', 'ellipsoid'].includes(c.shape)) {
      throw new Error('Cấu kiện không hợp lệ: ' + c.id);
    }
  }
  for (const opening of house.openings) {
    if (!['x','z'].includes(opening.axis) || !['door','window'].includes(opening.kind)
      || !tuple([opening.start, opening.end, opening.offset, opening.sill, opening.head], 5)
      || opening.start >= opening.end || opening.sill >= opening.head
      || !Object.hasOwn(evidence, opening.state)) throw new Error('Ô cửa không hợp lệ: ' + opening.id);
    if (opening.swing && (opening.kind!=='door' || !assemblies.has(opening.swing.assembly)
      || !tuple(opening.swing.pivot,3) || !Number.isFinite(opening.swing.closedAngle))) {
      throw new Error('Trục quay cửa không hợp lệ: ' + opening.id);
    }
  }
  return house;
}

export function roomAt(rooms, x, z) {
  return rooms.find(({ bounds: [x0,z0,x1,z1] }) => x >= x0 && x <= x1 && z >= z0 && z <= z1);
}

export function measurement(a, b) {
  const [dx, dy, dz] = b.map((value, index) => value - a[index]);
  return { distance: Math.hypot(dx, dy, dz), horizontal: Math.hypot(dx, dz), vertical: Math.abs(dy) };
}

export function dimensions({ bounds }) {
  return bounds.slice(3).map((value, i) => value - bounds[i]);
}

export function rotateBoundsY(bounds, [px,,pz], angle) {
  const [x0,y0,z0,x1,y1,z1] = bounds;
  const cos = Math.cos(angle), sin = Math.sin(angle);
  const rotated = [[x0,z0],[x0,z1],[x1,z0],[x1,z1]].map(([x,z])=>[
    px+(x-px)*cos+(z-pz)*sin, pz-(x-px)*sin+(z-pz)*cos,
  ]);
  const xs = rotated.map(p=>p[0]), zs = rotated.map(p=>p[1]);
  return [Math.min(...xs),y0,Math.min(...zs),Math.max(...xs),y1,Math.max(...zs)];
}

export function summary(house) {
  const [length, width] = house.storeys[0].footprint;
  return {
    footprint: length * width,
    rooms: house.rooms.map(({ name, bounds: [x0,z0,x1,z1], state }) => ({ name, area: (x1 - x0) * (z1 - z0), state })),
    doors: house.openings.filter(o => o.kind === 'door').length,
    windows: house.openings.filter(o => o.kind === 'window').length,
    parts: house.components.length,
  };
}

export function renovationParts(house, scenario) {
  return house.components.map(part => {
    const offset = scenario?.offsets?.[part.assembly];
    if (!offset || offset.every(value => value === 0)) return part;
    return { ...part, state: 'proposed', bounds: part.bounds.map((value, i) => value + offset[i % 3]) };
  });
}

export function validateOffset(house, assemblyId, offset) {
  if (!tuple(offset, 3) || offset[1] !== 0 || !house.assemblies.some(a => a.id === assemblyId && a.movable)) {
    throw new Error('Chỉ được dịch cụm nội thất rời trên mặt sàn.');
  }
  const moved = renovationParts(house, { offsets: { [assemblyId]: offset } }).filter(p => p.assembly === assemblyId);
  if (!moved.length) throw new Error('Cụm nội thất chưa có hình học.');
  const room = house.rooms.find(r => r.id === moved[0].room);
  const [x0,z0,x1,z1] = room.bounds;
  if (moved.some(p => p.bounds[0] < x0 || p.bounds[3] > x1 || p.bounds[2] < z0 || p.bounds[5] > z1)) {
    throw new Error('Vị trí mới vượt khỏi phạm vi phòng; hãy giảm độ dịch chuyển.');
  }
  return offset;
}

export function parseWorkspace(raw, house) {
  const value = JSON.parse(raw);
  if (value?.version !== 1 || value.houseId !== house.id || !Array.isArray(value.scenarios)
    || !Array.isArray(value.issues) || !Array.isArray(value.views)) throw new Error('Tệp dự án không tương thích.');
  const ids = new Set();
  for (const scenario of value.scenarios) {
    if (!sourceId(scenario?.id) || ids.has(scenario.id) || typeof scenario.name !== 'string'
      || !scenario.offsets || typeof scenario.offsets !== 'object' || Array.isArray(scenario.offsets)) {
      throw new Error('Phương án không hợp lệ.');
    }
    ids.add(scenario.id);
    for (const [id, offset] of Object.entries(scenario.offsets)) validateOffset(house, id, offset);
  }
  const components = new Set(house.components.map(c => c.id));
  if (value.issues.some(i => !i || typeof i.title !== 'string' || !components.has(i.component))
    || value.views.some(v => !v || typeof v.name !== 'string' || !tuple(v.position, 3)
      || !tuple(v.target, 3) || !Number.isFinite(v.fov) || v.fov < 10 || v.fov > 110)) {
    throw new Error('Ghi chú hoặc góc nhìn không hợp lệ.');
  }
  return value;
}

export const createWorkspace = (houseId) => ({ version: 1, houseId, scenarios: [], issues: [], views: [] });
