import * as THREE from 'three';

export function createModel(house, parts = house.components) {
  const scene = new THREE.Group();
  const root = new THREE.Group();
  scene.add(root);
  const shapes = {
    box: new THREE.BoxGeometry(1,1,1),
    ellipsoid: new THREE.SphereGeometry(.5,16,10),
    cylinder: new THREE.CylinderGeometry(.5,.5,1,16),
    cylinder_x: new THREE.CylinderGeometry(.5,.5,1,16).rotateZ(-Math.PI / 2),
  };
  const materials = new Map();
  const groups = new Map();
  for (const c of parts) {
    if (!groups.has(c.layer)) {
      const group = new THREE.Group();
      group.name = c.layer;
      groups.set(c.layer, group);
      root.add(group);
    }
    if (!materials.has(c.material)) {
      const source = house.materials[c.material];
      const material = new THREE.MeshStandardMaterial({
        color: source.color, roughness: source.roughness, opacity: source.opacity,
        transparent: source.opacity < 1, depthWrite: source.opacity === 1,
        side: source.opacity < 1 ? THREE.DoubleSide : THREE.FrontSide,
      });
      material.name = c.material;
      materials.set(c.material, material);
    }
    const mesh = new THREE.Mesh(shapes[c.shape], materials.get(c.material));
    mesh.name = c.name;
    mesh.userData.component = c;
    mesh.position.fromArray(c.bounds.slice(0,3).map((v,i) => (v + c.bounds[i+3]) / 2));
    mesh.scale.fromArray(c.bounds.slice(0,3).map((v,i) => c.bounds[i+3] - v));
    groups.get(c.layer).add(mesh);
  }
  return scene;
}
