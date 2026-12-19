const materials = {
  'Interior walnut wood': {color:'#80583e',roughness:.59,opacity:1},
  'Interior oak wood': {color:'#ad8054',roughness:.67,opacity:1},
  'Interior rattan': {color:'#c8a573',roughness:.91,opacity:1},
  'Interior cane shadow': {color:'#8b694a',roughness:.92,opacity:1},
  'Interior cream linen': {color:'#ebe0cc',roughness:.91,opacity:1},
  'Interior indigo fabric': {color:'#405b68',roughness:.9,opacity:1},
  'Interior rust fabric': {color:'#a36149',roughness:.89,opacity:1},
  'Interior cream stone': {color:'#ded7c6',roughness:.44,opacity:1},
  'Interior dark metal': {color:'#454641',roughness:.49,opacity:1},
  'Interior brass': {color:'#b59159',roughness:.37,opacity:1},
  'Interior ceramic': {color:'#d8ddd2',roughness:.32,opacity:1},
  'Interior blue glaze': {color:'#395e74',roughness:.34,opacity:1},
  'Interior leaves': {color:'#6b7a4b',roughness:.9,opacity:1},
};
const layer = 'Vietnamese interior';
const walnut = 'Interior walnut wood', oak = 'Interior oak wood', brass = 'Interior brass';
const cream = 'Interior cream linen', indigo = 'Interior indigo fabric', rust = 'Interior rust fabric';
const cane = 'Interior rattan', caneShadow = 'Interior cane shadow';
const ceramic = 'Interior ceramic', blue = 'Interior blue glaze';

export function createInterior(existing, upperConcept) {
  if (existing.sample || !upperConcept) return null;
  const ground = existing.storeys[0];
  const upper = upperConcept.house.storeys[0];
  const model = {layers:{[layer]:'Nội thất Việt đề xuất'},materials};
  const groundParts = [], upperParts = [];

  function forRoom(floor,room) {
    const target = floor===upper ? upperParts : groundParts;
    function part(id,name,material,[x0,z0,x1,z1],bottom,top,shape='box') {
      target.push({id:`viet-${floor.id}-${room}-${id}`,name,kind:'furniture',storey:floor.id,room,layer,material,
        bounds:[x0,floor.level+bottom,z0,x1,floor.level+top,z1],shape,assembly:null,
        state:'proposed',source:'noi-that-viet-de-xuat'});
    }
    function legs(id,name,material,[x0,z0,x1,z1],height,size=.07) {
      for (const [i,[x,z]] of [[x0,z0],[x1-size,z0],[x0,z1-size],[x1-size,z1-size]].entries()) {
        part(id+'-leg-'+i,name,material,[x,z,x+size,z+size],.012,height);
      }
    }
    function table(id,name,[x0,z0,x1,z1],height,material=walnut) {
      legs(id,'Chân '+name.toLowerCase(),material,[x0+.055,z0+.055,x1-.055,z1-.055],height-.06);
      part(id+'-apron',name,material,[x0+.04,z0+.04,x1-.04,z1-.04],height-.13,height-.056);
      part(id,name,material,[x0,z0,x1,z1],height-.06,height);
    }
    function canePanel(id,x0,x1,z,bottom,top) {
      part(id+'-inset','Nền mây đan',caneShadow,[x0,z,x1,z+.012],bottom,top);
      const strands = Math.ceil((x1-x0)/.035);
      for (let i=0;i<strands;i++) {
        const x = x0+(x1-x0)*(i+.5)/strands;
        part(id+'-cane-'+i,'Sợi mây đan',cane,[x-.004,z+.011,x+.004,z+.019],bottom,top);
      }
      for (let y=bottom+.027,i=0;y<top;y+=.037,i++) {
        part(id+'-cross-'+i,'Sợi mây ngang',cane,[x0,z+.016,x1,z+.021],y,y+.004);
      }
    }
    function bench(id,[x0,z0,x1,z1],withArms=true) {
      legs(id,'Chân ghế gỗ',walnut,[x0,z0,x1,z1],.39);
      part(id,'Ghế gỗ tựa mây',walnut,[x0,z0,x1,z1],.36,.425);
      part(id+'-seat','Đệm ghế vải màu kem',cream,[x0+.075,z0+.095,x1-.075,z1-.055],.425,.49);
      part(id+'-back-bottom','Đố gỗ dưới',walnut,[x0,z0,x1,z0+.072],.462,.535);
      part(id+'-back-rail','Đố gỗ trên',walnut,[x0,z0,x1,z0+.072],.825,.887);
      const split=(x1-x0)/3;
      for (let i=0;i<4;i++) {
        const x = Math.min(x0+i*split,x1-.062);
        part(id+'-back-post-'+i,'Trụ tựa ghế gỗ',walnut,[x,z0,x+.062,z0+.074],.39,.886);
        if (i<3) canePanel(id+'-back-'+i,x+.066,x0+(i+1)*split-.051,z0+.03,.536,.825);
      }
      for (const [i,x] of [x0+.012,x1-.073].entries()) {
        if (withArms) part(id+'-arm-'+i,'Tay ghế gỗ',oak,[x,z0+.053,x+.061,z1-.007],.622,.68);
        const cushionX = i===0 ? x0+.24 : x1-.43;
        part(id+'-cushion-'+i,'Gối tựa',i===0?indigo:rust,[cushionX,z0+.11,cushionX+.22,z0+.26],.46,.735,'ellipsoid');
      }
    }
    function bed(id,[x0,z0,x1,z1],accent=indigo) {
      legs(id,'Chân giường',walnut,[x0,z0,x1,z1],.25);
      part(id,'Giường gỗ',oak,[x0,z0,x1,z1],.22,.35);
      part(id+'-head','Đầu giường nan gỗ',walnut,[x1-.07,z0-.012,x1,z1+.012],.32,.98);
      for (let z=z0+.095,i=0;z<z1-.05;z+=.095,i++) {
        part(id+'-head-slat-'+i,'Nan đầu giường',oak,[x1-.096,z,x1-.067,z+.027],.53,.87);
      }
      part(id+'-mattress','Nệm vải kem',cream,[x0+.03,z0+.039,x1-.073,z1-.039],.35,.53);
      part(id+'-quilt','Chăn phủ',accent,[x0+.055,z0+.053,x1-.56,z1-.053],.53,.567);
      part(id+'-fold','Nếp gấp chăn',accent,[x1-.66,z0+.053,x1-.54,z1-.053],.564,.597);
      for (const [i,z] of [z0+.15,z0+(z1-z0)/2+.04].entries()) {
        part(id+'-pillow-'+i,'Gối vải kem',cream,[x1-.53,z,x1-.13,z+.54],.505,.663,'ellipsoid');
      }
    }
    function cupboard(id,[x0,z0,x1,z1],height) {
      part(id,'Tủ gỗ',walnut,[x0,z0,x1,z1],.04,height);
      for (const [i,x] of [x0+.05,(x0+x1)/2+.02].entries()) {
        const end = i===0?(x0+x1)/2-.02:x1-.05;
        canePanel(id+'-door-'+i,x,end,z1+.006,.13,height-.12);
        const handle = i===0?end-.05:x+.045;
        part(id+'-pull-'+i,'Tay nắm tủ',brass,[handle,z1+.023,handle+.022,z1+.056],
          height*.52,height*.62);
      }
    }
    function ceramicSet(id,x,z,y) {
      part(id+'-tray','Khay gỗ',walnut,[x-.28,z-.17,x+.28,z+.17],y,y+.023);
      part(id+'-pot','Ấm trà men xanh',blue,[x-.105,z-.09,x+.08,z+.09],y+.024,y+.17,'ellipsoid');
      part(id+'-spout','Vòi ấm trà',blue,[x+.052,z-.028,x+.139,z+.027],y+.083,y+.145,'ellipsoid');
      part(id+'-lid','Nắp ấm',ceramic,[x-.063,z-.047,x+.045,z+.047],y+.145,y+.183,'ellipsoid');
      for (const [i,[dx,dz]] of [[-.19,.08],[.16,.08],[.17,-.08],[-.17,-.08]].entries()) {
        part(id+'-cup-'+i,'Chén trà men ngà',ceramic,[x+dx-.040,z+dz-.038,x+dx+.04,z+dz+.038],y+.023,y+.082,'cylinder');
      }
    }
    return {part,table,bench,bed,cupboard,ceramicSet};
  }

  const living = forRoom(ground,'living');
  living.bench('bench',[.98,.28,3.74,1.02]);
  living.table('tea-table','Bàn trà gỗ',[1.44,1.24,2.92,1.94],.56);
  living.ceramicSet('tea-set',2.18,1.58,.56);
  living.cupboard('shoe-cabinet',[.27,.25,.85,.59],.83);
  living.part('rug','Chiếu dệt màu cói',cane,[1.11,1.05,3.24,2.07],.004,.023);
  for (const [i,z] of [1.10,2.0].entries()) {
    living.part('rug-border-'+i,'Viền chiếu chàm',indigo,[1.13,z,3.22,z+.036],.021,.028);
  }

  const bedroom = forRoom(ground,'bedroom');
  bedroom.bed('bed',[8.42,.69,10.55,2.25]);
  bedroom.cupboard('wardrobe',[8.2,.18,10.51,.58],2.05);
  bedroom.table('bedside','Táp đầu giường',[10.06,2.42,10.54,2.85],.53,oak);

  const kitchen = forRoom(ground,'kitchen');
  function counter(id,[x0,z0,x1,z1]) {
    kitchen.part(id,'Tủ bếp dưới',oak,[x0,z0,x1,z1],.08,.845);
    kitchen.part(id+'-top','Mặt bếp giả đá sáng','Interior cream stone',[x0-.02,z0-.016,x1+.016,z1+.023],.845,.902);
  }
  counter('base-counter',[11.44,.18,14.27,.72]);
  counter('return-counter',[14.23,.759,14.75,2.6]);
  for (let i=0;i<5;i++) {
    const x = 11.5+i*.54;
    kitchen.part('counter-front-'+i,'Cánh tủ bếp gỗ',walnut,[x,.721,x+.5,.745],.13,.81);
    kitchen.part('counter-pull-'+i,'Tay nắm tủ',brass,[x+.16,.745,x+.34,.775],.704,.728);
  }
  kitchen.part('sink','Chậu rửa minh họa','Interior dark metal',[14.31,1.16,14.7,1.79],.895,.913);
  kitchen.part('sink-basin','Bồn chậu inox','Interior cream stone',[14.35,1.2,14.66,1.74],.912,.921);
  kitchen.part('tap-stem','Thân vòi rửa','Interior dark metal',[14.65,1.43,14.69,1.475],.919,1.13,'cylinder');
  kitchen.part('tap-top','Vòi rửa','Interior dark metal',[14.53,1.431,14.68,1.478],1.103,1.137);
  kitchen.part('cooktop','Bếp đặt trên mặt tủ','Interior dark metal',[12.74,.27,13.36,.64],.901,.923);
  for (const [i,x] of [12.9,13.2].entries()) {
    kitchen.part('burner-'+i,'Vòng bếp',walnut,[x-.104,.35,x+.104,.56],.923,.937,'cylinder');
  }
  kitchen.table('dining-table','Bàn ăn gỗ',[11.95,2.46,13.57,3.22],.76,oak);
  for (const [i,[x,z]] of [[12.14,1.98],[12.88,1.98],[12.14,3.26],[12.88,3.26]].entries()) {
    kitchen.table('dining-stool-'+i,'Ghế đôn gỗ',[x,z,x+.40,z+.39],.44,walnut);
  }
  kitchen.part('serving-plate','Đĩa gốm men ngà',ceramic,[12.61,2.68,12.94,3.01],.76,.801,'cylinder');
  for (const [i,[x,z]] of [[12.31,2.59],[13.24,2.59],[12.31,3.08],[13.24,3.08]].entries()) {
    kitchen.part('rice-bowl-'+i,'Bát cơm men ngà',ceramic,[x-.075,z-.075,x+.075,z+.075],.768,.836,'cylinder');
    kitchen.part('rice-bowl-rim-'+i,'Lòng bát men lam',blue,[x-.059,z-.059,x+.059,z+.059],.833,.837,'cylinder');
    for (const [j,offset] of [.10,.121].entries()) {
      kitchen.part('chopstick-'+i+'-'+j,'Đũa gỗ',walnut,[x-.11,z+offset,x+.13,z+offset+.008],.76,.768);
    }
  }

  for (const [room,area,wardrobe,accent] of [
    ['room-one',[7.99,.83,10.09,2.38],[7.23,.21,8.66,.70],rust],
    ['room-two',[11.27,.84,13.37,2.39],[10.47,.21,11.90,.71],indigo],
  ]) {
    const space = forRoom(upper,room);
    space.bed('bed',area,accent);
    const [,,x1,z1] = area;
    space.table('bedside','Táp đầu giường',[x1-.52,z1+.06,x1-.08,z1+.43],.54,oak);
    space.cupboard('wardrobe',wardrobe,1.95);
  }

  const worship = forRoom(upper,'worship');
  worship.table('altar','Bàn thờ gỗ',[1.71,3.35,3.31,3.96],1.13,walnut);
  worship.part('altar-frieze','Mặt yếm bàn thờ',oak,[1.75,3.32,3.27,3.40],.91,1.08);
  for (let x=1.87,i=0;x<3.24;x+=.14,i++) {
    worship.part('altar-frieze-'+i,'Chi tiết nan gỗ',walnut,[x,3.312,x+.035,3.335],.934,1.056);
  }
  worship.part('altar-backing','Vách gỗ sau bàn thờ',walnut,[1.71,3.96,3.32,4.02],1.14,2.43);
  for (let x=1.8,i=0;x<3.27;x+=.062,i++) {
    worship.part('wall-slat-'+i,'Nan gỗ trang trí',oak,[x,3.929,x+.026,3.967],1.15,2.41);
  }
  worship.part('censer','Bát hương men lam',blue,[2.39,3.55,2.63,3.77],1.13,1.30,'cylinder');
  for (const [i,x] of [1.93,3.10].entries()) {
    worship.part('vase-'+i,'Bình gốm',ceramic,[x-.078,3.64,x+.078,3.797],1.133,1.43,'ellipsoid');
  }
  worship.part('offering-tray','Đĩa men ngà',ceramic,[2.19,3.38,2.39,3.56],1.131,1.16,'cylinder');
  return {model,groundParts,upperParts};
}
