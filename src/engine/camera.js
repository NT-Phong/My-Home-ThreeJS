import * as THREE from 'three';

// Keep a usable horizontal frame as the viewport narrows. The vertical limit
// keeps a phone held in portrait from stretching the room at the edges.
export function roomFov(aspect, horizontal, minimum, maximum = 90) {
  const halfWidth = Math.tan(THREE.MathUtils.degToRad(horizontal / 2));
  const vertical = THREE.MathUtils.radToDeg(2 * Math.atan(halfWidth / aspect));
  return THREE.MathUtils.clamp(vertical, minimum, maximum);
}

export function overviewFrame(storey, aspect, fov, eyeDirection) {
  const [length, width] = storey.footprint;
  const target = new THREE.Vector3(length / 2, storey.level + storey.height / 2, width / 2);
  const direction = eyeDirection ? new THREE.Vector3(...eyeDirection).normalize() : aspect < .82
    ? new THREE.Vector3(-.94, .9, .54).normalize()
    : new THREE.Vector3(-.32, .72, 1).normalize();
  const right = new THREE.Vector3(0, 1, 0).cross(direction).normalize();
  const up = new THREE.Vector3().crossVectors(direction, right);
  const tanY = Math.tan(THREE.MathUtils.degToRad(fov / 2));
  const offset = new THREE.Vector3();
  let distance = 0;
  for (const x of [-length / 2, length / 2]) {
    for (const y of [-storey.height / 2 - .2, storey.height / 2]) {
      for (const z of [-width / 2, width / 2]) {
        offset.set(x, y, z);
        const depth = offset.dot(direction);
        distance = Math.max(distance,
          depth + Math.abs(offset.dot(right)) / (tanY * aspect * .90),
          depth + Math.abs(offset.dot(up)) / (tanY * .82));
      }
    }
  }
  return { target, position: target.clone().addScaledVector(direction, distance) };
}
