// A conservative XZ capsule approximation for the currently documented floor.
export function obstaclesFor(parts, eye, level) {
  const solid = new Set(['wall','door','window','stair','furniture']);
  return parts.filter(p => solid.has(p.kind) && p.bounds[4] > level + .16 && p.bounds[1] < eye + .05);
}

export function canStand(x, z, obstacles, footprint, radius = .19) {
  if (x < radius || z < radius || x > footprint[0] - radius || z > footprint[1] - radius) return false;
  return !obstacles.some(({ bounds: [x0,,z0,x1,,z1] }) => {
    const dx = Math.max(x0 - x, 0, x - x1);
    const dz = Math.max(z0 - z, 0, z - z1);
    return dx*dx + dz*dz < radius*radius;
  });
}

export function moveOnFloor(position, dx, dz, obstacles, footprint) {
  let [x,z] = position;
  const steps = Math.max(1, Math.ceil(Math.hypot(dx,dz)/.08));
  const sx = dx / steps, sz = dz / steps;
  for (let i=0; i<steps; i++) {
    if (canStand(x+sx,z,obstacles,footprint)) x += sx;
    if (canStand(x,z+sz,obstacles,footprint)) z += sz;
  }
  return [x,z];
}
