// A conservative XZ capsule approximation for the currently documented floor.
export function obstaclesFor(parts, eye, level) {
  const solid = new Set(['wall','door','window','stair','furniture']);
  return parts.filter(p => solid.has(p.kind) && p.bounds[4] > level + .16 && p.bounds[1] < eye + .05);
}

export function canStand(x, z, obstacles, footprint, radius = .19, minimumX = 0) {
  if (x < minimumX+radius || z < radius || x > footprint[0] - radius || z > footprint[1] - radius) return false;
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

const stepLimit = .225;

// Follow the actual treads. A gap or an unreachable landing leaves the
// current foot position in place instead of switching storeys at the same XZ.
export function moveOnStairs(position, dx, dz, surfaces, obstacles, eye, radius = .19) {
  let [x,y,z] = position;
  const steps = Math.max(1,Math.ceil(Math.hypot(dx,dz)/.06));
  function tryMove(nx,nz) {
    let support = -Infinity;
    for (const [x0,,z0,x1,top,z1] of surfaces) {
      if (top>support && Math.abs(top-y)<=stepLimit && nx>=x0-1e-6 && nx<=x1+1e-6 && nz>=z0-1e-6 && nz<=z1+1e-6) {
        support = top;
      }
    }
    if (!Number.isFinite(support)) return;
    const blocked = obstacles.some(({bounds:[x0,y0,z0,x1,y1,z1],kind})=>{
      const clearance = kind==='stair' ? stepLimit : .045;
      if (y1<=support+clearance || y0>=support+eye+.03) return false;
      const ox = Math.max(x0-nx,0,nx-x1), oz = Math.max(z0-nz,0,nz-z1);
      return ox*ox+oz*oz<radius*radius;
    });
    if (!blocked) [x,y,z] = [nx,support,nz];
  }
  for (let i=0; i<steps; i++) {
    if (dx) tryMove(x+dx/steps,z);
    if (dz) tryMove(x,z+dz/steps);
  }
  return [x,y,z];
}

// Segment sweep against padded AABBs. A camera never eases outward through a new obstacle.
export function cameraTravel(from, to, obstacles, radius = .12) {
  let travel = 1;
  const displacement = to.map((value,i)=>value-from[i]);
  for (const {bounds} of obstacles) {
    let enter = 0, leave = travel;
    for (let axis=0; axis<3 && enter<=leave; axis++) {
      const low = bounds[axis]-radius, high = bounds[axis+3]+radius;
      const velocity = displacement[axis];
      if (Math.abs(velocity)<1e-9) {
        if (from[axis]<low || from[axis]>high) leave = -1;
        continue;
      }
      const a = (low-from[axis])/velocity, b = (high-from[axis])/velocity;
      enter = Math.max(enter,Math.min(a,b));
      leave = Math.min(leave,Math.max(a,b));
    }
    if (enter<=leave) travel = Math.max(0,enter-.015);
  }
  return travel;
}
