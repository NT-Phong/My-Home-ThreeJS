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
      || !['box', 'cylinder', 'cylinder_x', 'ellipsoid'].includes(c.shape)
      || (c.transform?.rise!==undefined && (c.shape!=='box' || !Number.isFinite(c.transform.rise)
        || !tuple(c.transform.center,3) || !tuple(c.transform.size,3) || c.transform.size.some(value=>value<=0)))) {
      throw new Error('Cấu kiện không hợp lệ: ' + c.id);
    }
  }
  for (const opening of house.openings) {
    if (!['x','z'].includes(opening.axis) || !['door','window'].includes(opening.kind)
      || !tuple([opening.start, opening.end, opening.offset, opening.sill, opening.head], 5)
      || opening.start >= opening.end || opening.sill >= opening.head
      || !Object.hasOwn(evidence, opening.state)) throw new Error('Ô cửa không hợp lệ: ' + opening.id);
    if (opening.swing && (opening.kind!=='door' || !assemblies.has(opening.swing.assembly)
      || !tuple(opening.swing.pivot,3) || !Number.isFinite(opening.swing.closedAngle)
      || (opening.swing.openAngle!==undefined && !Number.isFinite(opening.swing.openAngle)))) {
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

export function assemblyEntity(house, parts, id) {
  const definition = house.assemblies.find(item => item.id === id);
  if (!definition) return undefined;
  const components = parts.filter(part => part.assembly === id);
  if (!components.length) return undefined;
  const bounds = [0,1,2].map(i=>Math.min(...components.map(p=>p.bounds[i])))
    .concat([3,4,5].map(i=>Math.max(...components.map(p=>p.bounds[i]))));
  const [first] = components;
  return { ...definition, bounds, room:first.room, storey:first.storey, components,
    materials: [...new Set(components.map(p=>p.material))],
    sources: [...new Set(components.map(p=>p.source))],
    states: [...new Set(components.map(p=>p.state))],
    pivot: [(bounds[0]+bounds[3])/2,bounds[1],(bounds[2]+bounds[5])/2] };
}

export function roomMargins(house, entity) {
  const room = house.rooms.find(r=>r.id===entity.room);
  if (!room) return undefined;
  const [x0,z0,x1,z1] = room.bounds;
  const [left,,front,right,,back] = entity.bounds;
  return [left-x0,x1-right,front-z0,z1-back];
}

export function rotatePointY([x,y,z], [px,,pz], angle) {
  const cosine = Math.cos(angle), sine = Math.sin(angle);
  return [px+(x-px)*cosine+(z-pz)*sine,y,pz-(x-px)*sine+(z-pz)*cosine];
}

export function rotateBoundsY(bounds, [px,,pz], angle) {
  const [x0,y0,z0,x1,y1,z1] = bounds;
  const rotated = [[x0,z0],[x0,z1],[x1,z0],[x1,z1]].map(([x,z])=>rotatePointY([x,0,z],[px,0,pz],angle));
  const xs = rotated.map(p=>p[0]), zs = rotated.map(p=>p[2]);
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
  const pivots = new Map(Object.entries(scenario?.rotations ?? {})
    .filter(([,angle])=>angle!==0)
    .map(([id])=>[id,assemblyEntity(house,house.components,id)?.pivot]));
  return house.components.map(part => {
    const offset = scenario?.offsets?.[part.assembly] ?? [0,0,0];
    const angle = scenario?.rotations?.[part.assembly] ?? 0;
    const pivot = pivots.get(part.assembly);
    if (!pivot && offset.every(value => value === 0)) return part;
    const bounds = (pivot ? rotateBoundsY(part.bounds,pivot,angle) : part.bounds).map((value,i)=>value+offset[i%3]);
    if (!pivot) return {...part,state:'proposed',bounds};
    const center = part.bounds.slice(0,3).map((v,i)=>(v+part.bounds[i+3])/2);
    const [x0,,z0,x1,,z1] = part.bounds;
    return {...part,state:'proposed',bounds,
      transform:{center:rotatePointY(center,pivot,angle).map((v,i)=>v+offset[i]),size:dimensions(part),angle},
      footprint:[[x0,z0],[x1,z0],[x1,z1],[x0,z1]].map(([x,z])=>{
        const rotated = rotatePointY([x,0,z],pivot,angle);
        return [rotated[0]+offset[0],rotated[2]+offset[2]];
      })};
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

function overlapsFootprint(polygon, bounds, angle) {
  const rectangle = [[bounds[0],bounds[2]],[bounds[3],bounds[2]],[bounds[3],bounds[5]],[bounds[0],bounds[5]]];
  const cosine = Math.cos(angle), sine = Math.sin(angle);
  for (const [x,z] of [[1,0],[0,1],[cosine,-sine],[sine,cosine]]) {
    const project = points=>points.map(([px,pz])=>px*x+pz*z);
    const a = project(polygon), b = project(rectangle);
    if (Math.min(Math.max(...a),Math.max(...b))-Math.max(Math.min(...a),Math.min(...b))<=.002) return false;
  }
  return true;
}

export function validatePlacement(house, id, offset, angle, scenario) {
  if (!tuple(offset,3) || offset[1]!==0 || !Number.isFinite(angle) || Math.abs(angle)>Math.PI*2) {
    throw new Error('Vị trí hoặc góc xoay không hợp lệ.');
  }
  const original = assemblyEntity(house,house.components,id);
  if (!original?.movable) throw new Error('Cụm này không được di chuyển.');
  const next = {offsets:{...scenario?.offsets,[id]:offset},rotations:{...scenario?.rotations,[id]:angle}};
  const parts = renovationParts(house,next);
  const moved = assemblyEntity(house,parts,id);
  const margins = roomMargins(house,moved);
  if (!margins || margins.some(gap=>gap < -1e-8)) throw new Error('Vị trí vượt khỏi phòng.');
  const b = moved.bounds;
  const blocking = new Set(['wall','door','window','stair','furniture']);
  for (const other of parts) {
    if (other.assembly===id || other.storey!==moved.storey || !blocking.has(other.kind)) continue;
    const obstacle = other.bounds;
    if (b[3]<=obstacle[0] || b[0]>=obstacle[3] || b[5]<=obstacle[2] || b[2]>=obstacle[5]) continue;
    const overlap = moved.components.some(part=>{
      const [ax,ay,az,bx,by,bz] = part.bounds;
      return Math.min(by,obstacle[4])-Math.max(ay,obstacle[1])>.002
        && overlapsFootprint(part.footprint ?? [[ax,az],[bx,az],[bx,bz],[ax,bz]],obstacle,angle);
    });
    if (overlap) throw new Error('Vị trí chồng lên ' + other.name + '.');
  }
  return next;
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
    for (const [id, offset] of Object.entries(scenario.offsets)) {
      if (!scenario.rotations?.[id]) validateOffset(house, id, offset);
    }
    if (scenario.rotations !== undefined) {
      if (!scenario.rotations || typeof scenario.rotations!=='object' || Array.isArray(scenario.rotations)) {
        throw new Error('Góc xoay của phương án không hợp lệ.');
      }
      for (const [id,angle] of Object.entries(scenario.rotations)) {
        if (!house.assemblies.some(a=>a.id===id && a.movable) || !Number.isFinite(angle) || Math.abs(angle)>Math.PI*2) {
          throw new Error('Góc xoay của phương án không hợp lệ.');
        }
        if (angle!==0) validatePlacement(house,id,scenario.offsets[id] ?? [0,0,0],angle,scenario);
      }
    }
  }
  const components = new Set([...house.components.map(c=>c.id),...house.assemblies.map(a=>a.id)]);
  if (value.issues.some(i => !i || typeof i.title !== 'string' || !components.has(i.component))
    || value.views.some(v => !v || typeof v.name !== 'string' || !tuple(v.position, 3)
      || !tuple(v.target, 3) || !Number.isFinite(v.fov) || v.fov < 10 || v.fov > 110)) {
    throw new Error('Ghi chú hoặc góc nhìn không hợp lệ.');
  }
  return value;
}

export const createWorkspace = (houseId) => ({ version: 1, houseId, scenarios: [], issues: [], views: [] });
