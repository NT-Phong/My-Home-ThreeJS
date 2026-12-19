import * as THREE from 'three';

export function createAvatar() {
  const avatar = new THREE.Group();
  const palette = Object.fromEntries(Object.entries({
    cloth:'#58695d', collar:'#aeb7a5', jeans:'#414d56', shoe:'#332e2a', sole:'#c6baa9',
    skin:'#b57e60', hair:'#342a24',
  }).map(([id,color])=>[id,new THREE.MeshStandardMaterial({color,roughness:.83,flatShading:true})]));
  const joint = (name,parent,x,y,z=0) => {
    const bone = new THREE.Group();
    bone.name = name;
    bone.position.set(x,y,z);
    parent.add(bone);
    return bone;
  };
  const form = (geometry, material, parent, position, size) => {
    const mesh = new THREE.Mesh(geometry,palette[material]);
    mesh.position.fromArray(position);
    mesh.scale.fromArray(size);
    parent.add(mesh);
  };
  const box = new THREE.BoxGeometry(1,1,1);
  const ball = new THREE.IcosahedronGeometry(.5,1);
  const taper = new THREE.CylinderGeometry(.48,.42,1,8);
  const pelvis = joint('Pelvis',avatar,0,.86);
  form(box,'jeans',pelvis,[0,0,0],[.29,.17,.22]);
  form(taper,'cloth',pelvis,[0,.245,0],[.43,.43,.25]);
  form(box,'collar',pelvis,[0,.46,-.015],[.17,.044,.17]);
  form(taper,'skin',pelvis,[0,.50,0],[.102,.10,.105]);
  form(ball,'skin',pelvis,[0,.628,-.012],[.225,.255,.214]);
  form(ball,'hair',pelvis,[0,.692,.017],[.229,.155,.218]);
  form(ball,'skin',pelvis,[0,.625,-.118],[.047,.043,.053]);
  for (const side of [-1,1]) {
    const id = side===1?'R':'L';
    form(ball,'skin',pelvis,[side*.109,.62,.004],[.042,.06,.035]);
    const arm = joint('Arm'+id,pelvis,side*.216,.37);
    form(taper,'cloth',arm,[0,-.109,0],[.125,.28,.14]);
    const elbow = joint('Elbow'+id,arm,0,-.257);
    form(taper,'cloth',elbow,[0,-.085,0],[.093,.18,.096]);
    form(ball,'skin',elbow,[0,-.21,-.005],[.079,.137,.088]);
    const thigh = joint('Thigh'+id,pelvis,side*.079,-.03);
    form(taper,'jeans',thigh,[0,-.176,0],[.148,.405,.158]);
    const knee = joint('Knee'+id,thigh,0,-.393);
    form(taper,'jeans',knee,[0,-.148,0],[.106,.345,.11]);
    form(box,'shoe',knee,[0,-.357,-.054],[.13,.114,.25]);
    form(box,'sole',knee,[0,-.409,-.054],[.132,.021,.254]);
  }
  const mixer = new THREE.AnimationMixer(avatar);
  function clip(name,duration,stride) {
    const t = [0,.25,.5,.75,1].map(value=>value*duration);
    const keys = (bone, axis, values)=>new THREE.NumberKeyframeTrack(bone+'.rotation['+axis+']',t,values);
    const tracks = [new THREE.NumberKeyframeTrack('Pelvis.position[y]',t,[.86,.86+stride*.034,.86,.86+stride*.034,.86])];
    for (const [side,sign] of [['L',1],['R',-1]]) {
      tracks.push(keys('Thigh'+side,'x',[.02,-stride*sign,.02,stride*sign,.02]));
      tracks.push(keys('Knee'+side,'x',[.03,sign>0?stride*.7:.06,.05,sign<0?stride*.7:.06,.03]));
      tracks.push(keys('Arm'+side,'x',[.01,stride*sign*.66,.01,-stride*sign*.66,.01]));
      tracks.push(keys('Arm'+side,'z',[.11*sign,.12*sign,.11*sign,.12*sign,.11*sign]));
      tracks.push(keys('Elbow'+side,'x',Array(5).fill(-.12-stride*.65)));
    }
    return mixer.clipAction(new THREE.AnimationClip(name,duration,tracks));
  }
  const actions = {idle:clip('Idle',1.9,0),walk:clip('Walk',.76,.46),run:clip('Run',.51,.69)};
  let active = actions.idle.play();
  let transitions = 0;
  return {
    avatar,
    animate(delta,motion,reducedMotion) {
      const next = actions[reducedMotion?'idle':motion];
      if (next!==active) {
        next.reset().play();
        active.crossFadeTo(next,.16,false);
        active = next;
        transitions = .17;
      }
      mixer.update(delta);
      transitions = Math.max(0,transitions-delta);
      return transitions>0;
    },
  };
}
