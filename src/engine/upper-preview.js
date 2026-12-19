import * as THREE from 'three';
import { createBatchedModel, createModel } from './model.js';
import { facadeMaterials, groundFacade } from '../domain/facade.js';
import { rotatePointY } from '../domain/house.js';

export function createUpperPreview(concept, existing) {
  const {house,stairBounds} = concept;
  const {level} = house.storeys[0];
  const parts = house.components.flatMap(part=>{
    if (part.layer==='Roof') return [];
    if (!['Shell','Interior','Facade','Facade leaves','Door leaves'].includes(part.layer)) return [part];
    const cut = level + (/^(front|right)-wall-|^facade-front-wall-/.test(part.id) ? .64 : 1.29);
    if (part.bounds[1]>=cut) return [];
    const bounds = [...part.bounds];
    bounds[4] = Math.min(bounds[4],cut);
    return [{...part,bounds}];
  });
  const model = createModel(house,parts);
  const full = createBatchedModel(house,house.components.filter(part=>part.layer!=='Door leaves'));
  const movingDoors = createModel(house,house.components.filter(part=>part.layer==='Door leaves'));
  full.add(movingDoors);
  const doorMeshes = new Map();
  for (const root of [movingDoors,model]) {
    root.traverse(mesh=>{
      const assembly = mesh.userData.component?.assembly;
      if (!assembly) return;
      if (!doorMeshes.has(assembly)) doorMeshes.set(assembly,[]);
      doorMeshes.get(assembly).push({mesh,center:mesh.position.toArray()});
      mesh.castShadow = mesh.receiveShadow = true;
    });
  }
  const entry = createModel({...existing,materials:{...existing.materials,...facadeMaterials}},groundFacade(existing));
  model.visible = full.visible = entry.visible = false;
  model.traverse(mesh=>{
    if (!mesh.isMesh) return;
    mesh.castShadow = !mesh.material.transparent && mesh.userData.component.layer!=='Floor';
    mesh.receiveShadow = true;
  });
  const highlight = new THREE.Box3Helper(new THREE.Box3(), '#ae5a33');
  highlight.visible = false;
  model.add(highlight);
  const [x0,z0,x1,z1] = stairBounds;
  const stairGuide = new THREE.LineLoop(
    new THREE.BufferGeometry().setFromPoints([[x0,z0],[x1,z0],[x1,z1],[x0,z1]].map(([x,z])=>new THREE.Vector3(x,level+.04,z))),
    new THREE.LineBasicMaterial({color:'#bc693c',depthTest:false}),
  );
  stairGuide.renderOrder = 4;
  model.add(stairGuide);
  return {
    model,full,entry,
    setDoorAngle({assembly,pivot},angle) {
      for (const {mesh,center} of doorMeshes.get(assembly) ?? []) {
        mesh.rotation.y = angle;
        mesh.position.fromArray(rotatePointY(center,pivot,angle));
      }
    },
    showExterior(showUpper,showGround) {
      entry.visible = showGround;
      for (const mesh of full.children) {
        if (mesh.name==='Facade leaves') mesh.visible = showUpper;
      }
    },
    select(room) {
      highlight.visible = Boolean(room);
      if (!room) return;
      const [x0,z0,x1,z1] = room.bounds;
      highlight.box.min.set(x0,level+.025,z0);
      highlight.box.max.set(x1,level+.04,z1);
    },
  };
}
