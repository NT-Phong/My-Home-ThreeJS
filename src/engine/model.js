import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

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
  const rakedBoxes = new Map();
  const shear = new THREE.Matrix4();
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
    let geometry = shapes[c.shape];
    if (c.transform?.rise) {
      const slope = c.transform.rise/c.transform.size[1];
      if (!rakedBoxes.has(slope)) {
        rakedBoxes.set(slope,geometry.clone().applyMatrix4(shear.makeShear(0,0,0,0,0,slope)));
      }
      geometry = rakedBoxes.get(slope);
    }
    const mesh = new THREE.Mesh(geometry, materials.get(c.material));
    mesh.name = c.name;
    mesh.userData.component = c;
    mesh.position.fromArray(c.transform?.center ?? c.bounds.slice(0,3).map((v,i) => (v + c.bounds[i+3]) / 2));
    mesh.scale.fromArray(c.transform?.size ?? c.bounds.slice(0,3).map((v,i) => c.bounds[i+3] - v));
    mesh.rotation.y = c.transform?.angle ?? 0;
    groups.get(c.layer).add(mesh);
  }
  return scene;
}

export function createBatchedModel(house, parts = house.components) {
  const source = createModel(house,parts);
  const model = new THREE.Group();
  const shapes = new Set();
  source.updateMatrixWorld(true);
  for (const layer of source.children[0].children) {
    const batches = new Map();
    for (const mesh of layer.children) {
      shapes.add(mesh.geometry);
      if (!batches.has(mesh.material)) batches.set(mesh.material,[]);
      batches.get(mesh.material).push(mesh.geometry.clone().applyMatrix4(mesh.matrixWorld));
    }
    for (const [material,geometries] of batches) {
      const mesh = new THREE.Mesh(mergeGeometries(geometries),material);
      mesh.name = layer.name;
      mesh.castShadow = !material.transparent && !['Floor','Roof','Terrain','Paving'].includes(layer.name);
      mesh.receiveShadow = true;
      model.add(mesh);
      for (const geometry of geometries) geometry.dispose();
    }
  }
  for (const shape of shapes) shape.dispose();
  return model;
}
