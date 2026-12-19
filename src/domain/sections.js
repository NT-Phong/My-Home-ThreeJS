export const sectionAxes = Object.freeze({
  x: { coordinate: 0, footprintIndex: 0, spanIndex: 1, title: 'Mặt cắt ngang', code: 'ngang' },
  z: { coordinate: 2, footprintIndex: 1, spanIndex: 0, title: 'Mặt cắt dọc', code: 'doc' },
});

export function planePosition(storey, axis, percentage) {
  if (!Number.isFinite(percentage)) throw new Error('Vị trí mặt cắt không hợp lệ.');
  const fraction = Math.min(100, Math.max(0, percentage)) / 100;
  if (axis === 'y') return storey.level + storey.height * fraction;
  if (!Object.hasOwn(sectionAxes, axis)) throw new Error('Trục mặt cắt không hợp lệ.');
  return storey.footprint[sectionAxes[axis].footprintIndex] * fraction;
}

const sectionKinds = new Set(['slab', 'stair', 'wall', 'door', 'window', 'ceiling']);

export function projectSection(storey, parts, axis, position) {
  if (!Object.hasOwn(sectionAxes, axis)) throw new Error('Chọn mặt cắt theo X hoặc Z.');
  const { coordinate, footprintIndex, spanIndex } = sectionAxes[axis];
  if (!Number.isFinite(position) || position < 0 || position > storey.footprint[footprintIndex]) {
    throw new Error('Mặt cắt nằm ngoài phạm vi tầng.');
  }
  const horizontal = coordinate === 0 ? 2 : 0;
  const face = [];
  for (const part of parts) {
    if (part.storey !== storey.id || part.shape !== 'box' || !sectionKinds.has(part.kind)) continue;
    const bounds = part.bounds;
    // Match the viewer's retained side (coordinate ≤ position). At a joint,
    // include the part ending at the plane and exclude the part starting there.
    if (position <= bounds[coordinate] || position > bounds[coordinate + 3]) continue;
    face.push({
      id: part.id,
      kind: part.kind,
      state: part.state,
      left: bounds[horizontal],
      right: bounds[horizontal + 3],
      bottom: bounds[1] - storey.level,
      top: bounds[4] - storey.level,
    });
  }
  return {
    span: storey.footprint[spanIndex],
    height: storey.height,
    face,
    below: Math.min(0, ...face.map(part => part.bottom)),
    above: Math.max(storey.height, ...face.map(part => part.top)),
  };
}
