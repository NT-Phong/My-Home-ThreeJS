const materials = {
  'Land grass': {color:'#84936e',roughness:.97,opacity:1},
  'Backyard ground': {color:'#a89b7b',roughness:.98,opacity:1},
  'Paving light': {color:'#bbb7a9',roughness:.86,opacity:1},
  'Paving warm': {color:'#afab9d',roughness:.9,opacity:1},
  'Paving joint': {color:'#858774',roughness:.97,opacity:1},
  'Canopy panel': {color:'#b6c1b9',roughness:.7,opacity:.88},
  'Frame charcoal': {color:'#4e5956',roughness:.55,opacity:1},
  'Fence panel': {color:'#d6d4c8',roughness:.9,opacity:1},
  'Fence cap': {color:'#a29f93',roughness:.83,opacity:1},
  'Planting soil': {color:'#685f49',roughness:.98,opacity:1},
  'Timber bark': {color:'#665747',roughness:.98,opacity:1},
  'Leaves olive': {color:'#75834c',roughness:.91,opacity:1},
  'Leaves moss': {color:'#526c4d',roughness:.92,opacity:1},
  'Leaves fresh': {color:'#8a995a',roughness:.91,opacity:1},
};

export function createSite(existing) {
  if (existing.sample) return null;
  const storey = existing.storeys[0];
  const [length,width] = storey.footprint;
  const {level} = storey;
  const front = -4.8, rear = length+3.6, left = -.85, right = width+2.35;
  const pathWidth = 1.35, pathEdge = width+pathWidth;
  const canopyDepth = 4.1;
  const bounds = [front,left,rear,right];
  const areas = [
    {id:'front-yard',name:'Sân trước',bounds:[front,left,0,right],point:[front+.85,level,width/2],
      yaw:-Math.PI/2,note:'Mái hiên vươn khoảng 4,1 m trong mô hình. Chiều sâu sân và vị trí chân mái đang ước lượng.'},
    {id:'side-yard',name:'Lối hông có cây',bounds:[0,width,length,pathEdge],point:[.75,level,width+pathWidth/2],
      yaw:-Math.PI/2,note:'Tạm đặt lối hông bên phải khi nhìn từ cửa chính. Dải đi bộ rộng khoảng 1,35 m, cây nằm về mép ngoài.'},
    {id:'backyard',name:'Đất phía sau',bounds:[length,left,rear,right],point:[length+.9,level,width+pathWidth/2],
      yaw:0,note:'Phần đất sau để mở, thể hiện đến hết phạm vi minh họa. Ranh đất và kích thước thật chưa có số đo.'},
  ];
  const layers = { Terrain:'Nền ngoại cảnh', Paving:'Sân và lối hông', Canopy:'Mái hiên trước',
    Fence:'Hàng rào bên trái', Plants:'Cây xanh' };
  const parts = [];
  function part(id,name,layer,material,kind,[x0,z0,x1,z1],low,high,shape='box') {
    const centerX = (x0+x1)/2;
    const room = layer==='Fence'?'left-fence':centerX<0?'front-yard':centerX>=length?'backyard':'side-yard';
    parts.push({id:'site-'+id,name,layer,material,kind,
      bounds:[x0,level+low,z0,x1,level+high,z1],shape,storey:storey.id,room,
      state:'proposed',source:'mo-ta-ngoai-canh',assembly:null});
  }
  part('terrain','Nền đất mô phỏng','Terrain','Land grass','slab',bounds,-.16,-.055);
  part('front-substrate','Nền sân trước','Paving','Paving joint','slab',[front,0,0,pathEdge],-.07,-.013);
  part('side-substrate','Nền đường hông','Paving','Paving joint','slab',[0,width,length+1.25,pathEdge],-.07,-.013);
  part('back-soil','Khoảng đất phía sau','Terrain','Backyard ground','slab',[length,.12,rear-.20,right-.14],-.077,-.038);
  function pave(id,x0,z0,x1,z1,rows,cols) {
    const dx=(x1-x0)/rows, dz=(z1-z0)/cols;
    for (let row=0;row<rows;row++) for (let col=0;col<cols;col++) {
      part(id+'-'+row+'-'+col,'Tấm lát sân','Paving',(row*3+col*5)%7<3?'Paving warm':'Paving light','slab',
        [x0+row*dx+.009,z0+col*dz+.009,x0+(row+1)*dx-.009,z0+(col+1)*dz-.009],-.011,-.002);
    }
  }
  pave('front-paver',front,0,0,pathEdge,8,10);
  pave('side-paver',0,width,length+1.25,pathEdge,25,2);
  pave('yard-turn',length,width-2.8,length+1.25,width,2,4);

  const canopy = [-canopyDepth,.03,0,width-.03];
  part('canopy-cover','Tấm mái hiên màu sáng','Canopy','Canopy panel','roof',canopy,2.79,2.85);
  for (const [index,x] of [-canopyDepth,-2.84,-1.42,-.08].entries()) {
    part('canopy-rib-'+index,'Thanh ngang mái hiên','Canopy','Frame charcoal','roof',
      [x,.03,x+.065,width-.03],2.72,2.795);
  }
  for (const [index,z] of [.03,1.79,3.57,width-.105].entries()) {
    part('canopy-long-'+index,'Thanh dọc mái hiên','Canopy','Frame charcoal','roof',
      [-canopyDepth,z,0,z+.075],2.72,2.795);
  }
  for (const [index,z] of [.12,width-.22].entries()) {
    part('canopy-post-'+index,'Cột mái hiên minh họa','Canopy','Frame charcoal','wall',
      [-canopyDepth+.06,z,-canopyDepth+.16,z+.10],0,2.75);
  }

  const fenceEnd = rear-.14;
  part('fence-run','Hàng rào chạy dọc bên trái','Fence','Fence panel','wall',[front,left,fenceEnd,left+.15],-.05,1.48);
  part('fence-coping','Nắp hàng rào','Fence','Fence cap','wall',[front,left-.025,fenceEnd,left+.175],1.48,1.55);
  const fenceBays = Math.ceil((fenceEnd-front)/2.8);
  for (let i=0;i<=fenceBays;i++) {
    const x = front+(fenceEnd-front)*i/fenceBays;
    part('fence-post-'+i,'Trụ hàng rào minh họa','Fence','Fence cap','wall',
      [x-.10,left-.035,x+.10,left+.20],-.05,1.69);
  }

  for (const [index,[x,z,scale]] of [[.85,pathEdge+.56,.85],[3.9,pathEdge+.6,1],[7.2,pathEdge+.59,.86],
    [10.6,pathEdge+.61,.91],[14.2,pathEdge+.58,1],[17.65,right-.61,1.17],[17.8,.90,1.21]].entries()) {
    const bedWidth = .25*scale;
    part('plant-bed-'+index,'Bồn đất trồng cây','Plants','Planting soil','slab',
      [x-.68,z-bedWidth,x+.68,z+bedWidth],-.042,.023,'ellipsoid');
    part('tree-trunk-'+index,'Thân cây minh họa','Plants','Timber bark','furniture',
      [x-.055,z-.055,x+.055,z+.055],.02,1.95*scale,'cylinder');
    for (const [crown,[dx,dz,y0,y1,r,material]] of [
      [-.19,-.05,1.48,2.41,.36,'Leaves moss'],[.23,0,1.6,2.61,.35,'Leaves olive'],
      [-.1,.11,1.97,2.93,.35,'Leaves fresh'],[.13,-.11,2.07,2.77,.30,'Leaves olive'],
    ].entries()) {
      part('tree-crown-'+index+'-'+crown,'Tán cây minh họa','Plants',material,'furniture',
        [x+dx-r,z+dz-r*.76,x+dx+r,z+dz+r*.76],y0*scale,y1*scale,'ellipsoid');
    }
    for (const [shrub,dx] of [-.48,.46].entries()) {
      part('shrub-'+index+'-'+shrub,'Cây thấp ven lối đi','Plants',shrub?'Leaves moss':'Leaves fresh','furniture',
        [x+dx-.20,z-.18,x+dx+.20,z+.20],0,.52*scale,'ellipsoid');
    }
  }

  const walkSurfaces = areas.map(({bounds:[x0,z0,x1,z1]})=>[x0,level-.08,z0,x1,level,z1]);
  return {model:{layers,materials},parts,bounds,areas,walkSurfaces,canopyDepth,pathWidth};
}
