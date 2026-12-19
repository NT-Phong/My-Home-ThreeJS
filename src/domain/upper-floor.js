import { validateHouse } from './house.js';
import { facadeMaterials, facadeSource, glazedFrontOpening } from './facade.js';

const source = 'lau-2-new.jpg';
const materials = {
  'Floor edge': {color:'#b9b4a5',roughness:.8,opacity:1},
  'Oak floor': {color:'#c8ad88',roughness:.68,opacity:1},
  'Hall floor': {color:'#dfdcd0',roughness:.72,opacity:1},
  'Wall': {color:'#f3eee1',roughness:.83,opacity:1},
  'Joinery': {color:'#87674a',roughness:.62,opacity:1},
  'Linen': {color:'#f2eee1',roughness:.9,opacity:1},
  'Textile': {color:'#72928a',roughness:.96,opacity:1},
  'Window': {color:'#82a4ac',roughness:.32,opacity:.55},
  'Stair glass': {color:'#b8dae0',roughness:.16,opacity:.26},
  'Stair trim': {color:'#454f51',roughness:.37,opacity:1},
  'Door wood': {color:'#a3805d',roughness:.62,opacity:1},
  'WC door': {color:'#d2d7d2',roughness:.62,opacity:1},
  'Flower pink': {color:'#b94d72',roughness:.84,opacity:1},
  'Flower white': {color:'#f2e7d5',roughness:.84,opacity:1},
  'WC tile': {color:'#bacbc7',roughness:.52,opacity:1},
  'WC ceramic': {color:'#faf9f2',roughness:.31,opacity:1},
  'WC glass': {color:'#bddbe0',roughness:.18,opacity:.24},
  'Gypsum ceiling': {color:'#f5f3ed',roughness:.94,opacity:1},
  'Roof cover': {color:'#dfded8',roughness:.87,opacity:1},
};

export function createUpperFloor(existing) {
  const ground = existing.storeys[0];
  const [length,width] = ground.footprint;
  const stair = existing.rooms.find(room=>room.id==='stair');
  if (existing.sample || length!==15 || width!==5.4 || !stair) return null;

  const [sx,sz,ex,ez] = stair.bounds;
  const level = ground.level + ground.height + .2;
  const height = ground.height;
  const balconyDepth = 1.2;
  const firstRoomWall = 7;
  const bedroomDivider = 10.27;
  const wcWall = 13.55;
  const hallWall = 4.16;
  const exteriorWall = .15;
  const worshipFront = .44;
  const worshipEnd = 4.94;
  const frontSplit = 4.02;
  const partition = .12;
  const halfPartition = partition/2;
  const sideWindows = existing.openings.filter(opening=>opening.kind==='window' && opening.axis==='x'
    && opening.offset>width/2).sort((a,b)=>a.start-b.start);
  const windowDetails = existing.components.filter(item=>item.kind==='window' && item.layer==='Right wall');
  const windowSources = new Set(windowDetails.map(item=>item.source));
  const windowMaterials = Object.fromEntries(windowDetails.map(item=>[item.material,existing.materials[item.material]]));
  const zones = [
    ['balcony','Ban công trước','Ban công',[-balconyDepth,0,0,width],
      'Bồn hoa phòng thờ đặt ngoài mặt kính, sát lan can. Cửa từ hành lang và độ vươn 1,20 m là bố trí ước lượng.'],
    ['worship','Phòng thờ','Phòng thờ',[worshipFront,.15,worshipEnd,hallWall-halfPartition],
      'Chiều dài phòng khoảng 4,50 m. Bồn hoa nằm ngoài ban công. Cửa gỗ mở vào phòng từ hành lang.'],
    ['stair-void','Ô chờ thang','Ô thang',[sx,sz,ex,ez],
      'Lan can kính đặt bên phải mỗi vế khi đi lên, dọc mép hở giữa hai vế thang. Chiếu nghỉ chừa khoảng quay. Cao độ lan can khoảng 0,95 m tính từ mũi bậc trong mô hình.'],
    ['room-one','Phòng 1','Phòng 1',[firstRoomWall+halfPartition,.15,bedroomDivider-halfPartition,hallWall-halfPartition],
      'Phòng ngủ ngay sau thang. Bản vẽ ghi 4 × 5 m. Phương án thu gọn để chừa lối đi và WC.'],
    ['room-two','Phòng 2','Phòng 2',[bedroomDivider+halfPartition,.15,wcWall-halfPartition,hallWall-halfPartition],
      'Phòng ngủ trước WC. Bản vẽ ghi 4 × 5 m. Phương án thu gọn để vừa phủ bì 15 × 5,4 m.'],
    ['wc','WC cuối nhà','WC',[wcWall+halfPartition,.15,14.85,5.25],
      'Khoang ngang cuối nhà, vào từ cuối hành lang. Chậu rửa, bồn cầu và khu tắm là bố trí minh họa.'],
    ['hall','Hành lang tầng 2','Hành lang',[.15,hallWall+halfPartition,wcWall-halfPartition,5.25],
      'Lối bên phải rộng khoảng 1,03 m tại vách phòng, có hai cửa sổ lấy sáng theo mẫu tầng trệt.'],
  ];
  const rooms = zones.map(([id,name,short,bounds,note],index)=>{
    const [x0,z0,x1,z1] = bounds;
    const pin = [(x0+x1)/2,level+.22,(z0+z1)/2];
    return {id,name,short,number:String(index+1),bounds,note,pin,state:'proposed',
      eye:[pin[0]-.6,level+1.6,pin[2]],look:[...pin]};
  });
  const house = {
    schemaVersion:1,id:'phong-house-upper-concept',name:'PHONG HOUSE · Phương án tầng 2',
    sample:false,units:'m',coordinates:existing.coordinates,
    storeys:[{id:'upper',name:'Tầng 2',level,height,heightState:'proposed',footprint:[length,width],footprintState:'documented'}],
    overview:{id:'upper-overview',name:'Toàn tầng 2',number:'⌂',
      note:'Ban công có bồn hoa phía trước phòng thờ. Hành lang có cửa sổ bên hông, nối phòng thờ, ô thang, hai phòng ngủ và WC cuối nhà.',
      photo:source,caption:'Bản vẽ tay lầu 2 mới của gia chủ. Hai phòng ghi 4 × 5 m trên giấy. Mô hình thu gọn hai phòng để chừa hành lang và WC trong khung nhà 15 × 5,4 m.'},
    rooms,layers:{Shell:'Bao che',Interior:'Vách và ô mở',Floor:'Sàn',Furniture:'Nội thất minh họa',Guard:'Lan can minh họa',
      Facade:'Cửa mặt tiền theo mẫu','Facade leaves':'Cánh cửa ra ban công',Balcony:'Ban công theo mẫu',
      Roof:'Mái và trần thạch cao',Connector:'Bậc nối đề xuất',Planting:'Bồn hoa ngoài ban công',
      Fixtures:'Thiết bị WC minh họa','Door leaves':'Cánh cửa phòng và WC'},
    materials:{...materials,...facadeMaterials,...windowMaterials,
      'Gypsum ceiling':existing.materials['Gypsum ceiling'] ?? materials['Gypsum ceiling'],
      'Stair finish':{color:'#aaa5a0',roughness:.62,opacity:1}},
    components:[],openings:[],assemblies:[],sources:[{id:source,label:'Bản vẽ tay lầu 2 mới'},
      {id:facadeSource,label:'Ảnh mặt tiền tham chiếu'},...existing.sources.filter(item=>windowSources.has(item.id))],
  };
  function part(id,name,room,layer,material,kind,x0,z0,x1,z1,bottom,top) {
    house.components.push({id,name,room,storey:'upper',layer,material,kind,
      bounds:[x0,level+bottom,z0,x1,level+top,z1],shape:'box',state:'proposed',source,assembly:null});
  }
  for (const [id,x0,z0,x1,z1] of [
    ['front',0,0,sx,width],['rear',ex,0,length,width],['left',sx,0,ex,sz],['right',sx,ez,ex,width],
  ]) part('floor-'+id,'Biên sàn minh họa','hall','Floor','Floor edge','slab',x0,z0,x1,z1,-.16,0);
  const finish = {worship:'Oak floor','room-one':'Oak floor','room-two':'Oak floor',wc:'WC tile'};
  for (const room of rooms.filter(room=>room.id!=='stair-void')) {
    part('finish-'+room.id,room.name,room.id,'Floor',finish[room.id]??'Hall floor','slab',...room.bounds,-.025,.012);
  }
  part('finish-balcony-recess','Sàn ngoài ô kính phòng thờ','balcony','Floor','Hall floor','slab',
    0,0,worshipFront-exteriorWall,frontSplit,-.025,.012);
  part('ceiling-gypsum','Trần thạch cao phẳng','hall','Roof','Gypsum ceiling','ceiling',
    0,0,length,width,height,height+.025);
  part('roof-sheet','Mặt mái ngoài minh họa','hall','Roof','Roof cover','roof',
    0,0,length,width,height+.025,height+.045);
  function wall(id,room,layer,axis,offset,start,end,thickness,openings=[]) {
    const box = (suffix,from,to,bottom,top,kind='wall',material='Wall')=>{
      if (from>=to || bottom>=top) return;
      const lo = offset-thickness/2, hi = offset+thickness/2;
      const bounds = axis==='x' ? [from,lo,to,hi] : [lo,from,hi,to];
      part(id+'-'+suffix,id,room,layer,material,kind,...bounds,bottom,top);
    };
    let edge = start;
    for (const [index,{kind,from,to,sill=0,head=2.1,framed=false}] of openings.entries()) {
      box('jamb-'+index,edge,from,0,height);
      box('sill-'+index,from,to,0,sill);
      box('head-'+index,from,to,head,height);
      if (kind==='window' && !framed) box('glass-'+index,from,to,sill,head,'window','Window');
      const roomName = room==='wc' ? 'WC cuối nhà' : rooms.find(item=>item.id===room).name.toLowerCase();
      const opening = {id:id+'-opening-'+index,name:kind==='door'?'Cửa '+roomName:'Cửa sổ đề xuất',
        kind,axis,offset,start:from,end:to,sill,head,state:'proposed'};
      house.openings.push(opening);
      if (kind==='door' && layer==='Interior') addInteriorDoor(opening,room);
      edge = to;
    }
    box('end',edge,end,0,height);
  }
  function addInteriorDoor(opening,room) {
    const {id,axis,offset,start,end,head} = opening;
    const assembly = id+'-leaf';
    const alongX = axis==='x';
    const frameWidth = .036;
    const jambDepth = .10;
    const near = start+frameWidth;
    const far = end-frameWidth;
    const handle = alongX ? far-.11 : near+.11;
    const leafCenter = offset+(alongX?-.027:.027);
    const pivot = alongX ? [near,level,leafCenter] : [leafCenter,level,far];
    opening.swing = {assembly,pivot,closedAngle:0,openAngle:(alongX?1:-1)*Math.PI/2};
    house.assemblies.push({id:assembly,name:opening.name,movable:false});
    function element(suffix,name,material,from,to,low,high,bottom,top,moving=false) {
      const bounds = alongX ? [from,low,to,high] : [low,from,high,to];
      part(id+'-'+suffix,name,room,moving?'Door leaves':'Interior',material,'door',...bounds,bottom,top);
      if (moving) house.components.at(-1).assembly = assembly;
    }
    const low = offset-jambDepth/2, high = offset+jambDepth/2;
    element('jamb-start','Khung cửa','Joinery',start,near,low,high,.013,head);
    element('jamb-end','Khung cửa','Joinery',far,end,low,high,.013,head);
    element('jamb-head','Đố cửa trên','Joinery',near,far,low,high,head-.042,head);
    const finish = room==='wc'?'WC door':'Door wood';
    element('leaf','Cánh '+opening.name,finish,near+.004,far-.004,leafCenter-.02,leafCenter+.02,.024,head-.049,true);
    element('panel','Tấm ốp cánh cửa',finish,near+.085,far-.085,leafCenter-.026,leafCenter+.026,.22,head-.24,true);
    element('handle','Tay nắm cửa','Facade metal',handle-.04,handle+.06,leafCenter-.059,leafCenter+.059,.99,1.02,true);
  }
  wall('front-wall-worship','worship','Shell','z',worshipFront-exteriorWall/2,0,frontSplit,exteriorWall,[
    {kind:'window',from:.37,to:3.88,sill:.48,head:2.46,framed:true},
  ]);
  wall('front-wall','hall','Shell','z',.075,frontSplit,width,.15,[
    {kind:'door',from:4.21,to:5.14,head:2.46},
  ]);
  wall('rear-wall','wc','Shell','z',length-.075,0,width,.15,[
    {kind:'window',from:1.38,to:2.48,sill:1.78,head:2.38},
  ]);
  wall('left-wall-front','worship','Shell','x',.075,worshipFront,firstRoomWall,.15);
  wall('left-wall-room-one','room-one','Shell','x',.075,firstRoomWall,bedroomDivider,.15,[
    {kind:'window',from:8.17,to:9.56,sill:.96,head:2.23},
  ]);
  wall('left-wall-room-two','room-two','Shell','x',.075,bedroomDivider,wcWall,.15,[
    {kind:'window',from:11.44,to:12.83,sill:.96,head:2.23},
  ]);
  wall('left-wall-wc','wc','Shell','x',.075,wcWall,length-.15,.15);
  wall('right-wall','hall','Shell','x',width-.075,.15,length-.15,.15,
    sideWindows.map(({start,end,sill,head})=>({kind:'window',from:start,to:end,sill,head,framed:true})));
  for (const opening of sideWindows) {
    for (const detail of windowDetails.filter(item=>item.bounds[0]>=opening.start-.05 && item.bounds[3]<=opening.end+.05)) {
      const bounds = detail.bounds.map((value,i)=>i%3===1 ? value-ground.level+level : value);
      house.components.push({...detail,id:'upper-'+opening.id+'-'+detail.id,bounds,storey:'upper',
        room:'hall',layer:'Shell',state:'proposed'});
    }
  }
  wall('front-wall-return','worship','Shell','x',frontSplit+.045,.15,worshipFront,.09);
  wall('worship-hall-wall','worship','Interior','x',hallWall,worshipFront,worshipEnd,partition,[
    {kind:'door',from:3.75,to:4.67},
  ]);
  wall('worship-stair-wall','worship','Interior','z',5,.15,hallWall+halfPartition,partition);
  wall('room-one-stair-wall','room-one','Interior','z',firstRoomWall,.15,hallWall+halfPartition,partition);
  wall('bedroom-divider','room-two','Interior','z',bedroomDivider,.15,hallWall-halfPartition,partition);
  wall('room-one-hall-wall','room-one','Interior','x',hallWall,firstRoomWall+halfPartition,bedroomDivider,partition,[
    {kind:'door',from:7.64,to:8.56},
  ]);
  wall('room-two-hall-wall','room-two','Interior','x',hallWall,bedroomDivider,wcWall-halfPartition,partition,[
    {kind:'door',from:10.91,to:11.83},
  ]);
  wall('wc-wall','wc','Interior','z',wcWall,.15,5.25,partition,[
    {kind:'door',from:4.27,to:5.16},
  ]);

  for (const opening of house.openings.filter(item=>item.id.startsWith('front-wall-'))) {
    const room = opening.kind==='door'?'hall':'worship';
    house.components.push(...glazedFrontOpening(house.storeys[0],opening,room));
  }

  function balconyGuard(id,x0,z0,x1,z1) {
    const alongX = x1-x0>z1-z0;
    const span = alongX ? x1-x0 : z1-z0;
    const add = (suffix,name,ax,az,bx,bz,bottom,top)=>{
      part(id+suffix,name,'balcony','Guard','Facade metal','wall',ax,az,bx,bz,bottom,top);
      house.components.at(-1).source = facadeSource;
    };
    add('-rail','Tay vịn minh họa',x0,z0,x1,z1,.88,.95);
    add('-lower-rail','Đố ngang dưới lan can',x0,z0,x1,z1,.095,.135);
    const count = Math.ceil(span/.135);
    for (let i=0; i<count; i++) {
      const offset = (span-.028)*i/Math.max(1,count-1);
      const x = x0+(alongX?offset:0), z = z0+(alongX?0:offset);
      add('-'+i,'Thanh lan can minh họa',
        x,z,alongX?x+.028:x1,alongX?z1:z+.028,.02,.88);
    }
  }
  balconyGuard('balcony-front',-balconyDepth,0,-balconyDepth+.05,4.26);
  balconyGuard('balcony-left',-balconyDepth+.05,0,0,.05);
  balconyGuard('balcony-right',-.74,width-.05,0,width);
  const balconyPart = (id,name,material,kind,x0,z0,x1,z1,bottom,top,shape='box')=>{
    part(id,name,'balcony','Balcony',material,kind,x0,z0,x1,z1,bottom,top);
    Object.assign(house.components.at(-1),{shape,source:facadeSource});
  };
  balconyPart('balcony-fascia','Diềm ban công màu kem','Balcony cream','slab',-balconyDepth,0,0,4.26,-.22,-.025);
  balconyPart('planter-stone','Bồn cây ốp đá xám','Balcony stone','furniture',-1.2,4.26,-.74,width,-.22,.68);
  balconyPart('planter-cap','Viền bồn cây','Balcony stone','furniture',-1.2,4.24,-.72,width,.68,.73);
  balconyPart('planter-soil','Bề mặt đất trồng','Planter soil','furniture',-1.15,4.33,-.78,5.34,.73,.74);
  for (let row=0;row<5;row++) {
    const bottom = -.208+row*.175;
    const seams = row%2?[4.272,4.55,5.04,5.389]:[4.272,4.72,5.12,5.389];
    for (let col=0;col<seams.length-1;col++) {
      balconyPart('planter-cladding-'+row+'-'+col,'Viên ốp mặt bồn',
        (row+col)%3===0?'Balcony stone light':'Balcony stone','furniture',
        -1.214,seams[col]+.004,-1.2,seams[col+1]-.004,bottom,bottom+.156);
    }
  }
  for (const [index,[x,z,top,span]] of [
    [-1.02,4.51,1.09,.12],[-.95,4.45,1.00,.10],[-.97,4.59,1.01,.10],
    [-.96,4.78,1.23,.13],[-1.05,4.7,1.12,.10],[-1.02,4.89,1.08,.12],
    [-.99,5.08,1.11,.11],[-1.07,5.16,1.02,.11],[-.93,5.22,.98,.09],
  ].entries()) {
    balconyPart('planter-leaves-'+index,'Tán cây minh họa',index%3?'Plant dark':'Plant light','furniture',
      x-span,z-span,x+span,z+span,.76,top,'ellipsoid');
  }
  function glassGuard(id,x0,z0,x1,z1) {
    const alongX = x1-x0>z1-z0;
    const span = alongX ? x1-x0 : z1-z0;
    const center = alongX ? (z0+z1)/2 : (x0+x1)/2;
    const edge = alongX ? x0 : z0;
    const panels = Math.ceil(span/1.18);
    const panelWidth = span/panels;
    function add(suffix,name,material,from,to,thickness,bottom,top) {
      const lo = center-thickness/2, hi = center+thickness/2;
      const bounds = alongX ? [edge+from,lo,edge+to,hi] : [lo,edge+from,hi,edge+to];
      part(id+suffix,name,'stair-void','Guard',material,'wall',...bounds,bottom,top);
    }
    add('-rail','Tay vịn mảnh ô thang','Stair trim',0,span,.035,.915,.95);
    for (let i=0;i<panels;i++) {
      const start = i*panelWidth;
      add('-glass-'+i,'Tấm kính trong ô thang','Stair glass',start+.008,start+panelWidth-.008,.016,.07,.915);
      for (const [index,fraction] of [.21,.79].entries()) {
        const position = start+panelWidth*fraction;
        add('-mount-'+i+'-'+index,'Chân kẹp kính minh họa','Stair trim',
          position-.028,position+.028,.038,.017,.145);
      }
    }
  }
  glassGuard('stair-left',sx,sz,sx+.04,ez);
  const groundTreads = existing.components.filter(part=>part.layer==='Stair core' &&
    ['Stone nosing','Turn landing'].includes(part.name));
  const landing = groundTreads.find(part=>part.name==='Turn landing').bounds;
  const nosings = groundTreads.filter(part=>part.name==='Stone nosing').map(part=>part.bounds)
    .sort((a,b)=>a[4]-b[4]);
  const lastTread = nosings.at(-1);
  const [returnX,, ,returnEndX,lastHeight,returnZ] = lastTread;
  const connector = 'stair-connector';
  part(connector,'Bậc nối lên lầu','stair-void','Connector','Stair finish','stair',
    returnX,returnZ-.004,returnEndX,ez,lastHeight-.12-level,(lastHeight+level)/2-level);
  glassGuard('stair-right',sx+.04,ez,returnX-.025,ez+.04);
  glassGuard('stair-end',ex-.04,sz,ex,ez);

  const lowerStart = nosings[0];
  const lowerEnd = nosings.findLast(bounds=>bounds[3]<returnX);
  const upperStart = nosings.find(bounds=>bounds[0]===returnX);
  // Each ascending flight faces the opposite direction. Its right edge faces the other flight.
  function rakedGuard(id,x,points) {
    for (let run=1; run<points.length; run++) {
      const [start,base] = points[run-1], [end,top] = points[run];
      const count = Math.ceil((end-start)/1.05);
      const span = (end-start)/count;
      const heightAt = z=>base+(top-base)*(z-start)/(end-start);
      function add(suffix,name,material,z0,z1,thickness,bottom,height) {
        const y0 = heightAt(z0)+bottom, y1 = heightAt(z1)+bottom;
        part(id+'-'+run+'-'+suffix,name,'stair-void','Guard',material,'wall',
          x-thickness/2,z0,x+thickness/2,z1,Math.min(y0,y1)-level,Math.max(y0,y1)+height-level);
        house.components.at(-1).transform = {
          center:[x,(y0+y1+height)/2,(z0+z1)/2],size:[thickness,height,z1-z0],angle:0,rise:y1-y0,
        };
      }
      add('cap','Nẹp trên lan can kính','Stair trim',start,end,.028,.923,.025);
      for (let i=0;i<count;i++) {
        const edge = start+i*span;
        add('glass-'+i,'Tấm kính lan can vế thang','Stair glass',edge+.006,edge+span-.006,.016,-.11,1.034);
        for (const fraction of [.25,.75]) {
          const z = edge+span*fraction;
          const y = heightAt(z)-level;
          part(id+'-'+run+'-mount-'+i+'-'+fraction,'Kẹp kính vế thang','stair-void','Guard','Stair trim','wall',
            x-.021,z-.026,x+.021,z+.026,y-.105,y+.045);
        }
      }
    }
  }
  rakedGuard('stair-flight-lower',lowerStart[3]-.003,[
    [landing[5]+.025,landing[4]],[lowerEnd[5],lowerEnd[4]],[lowerStart[5],lowerStart[4]],
  ]);
  rakedGuard('stair-flight-upper',upperStart[0]+.004,[
    [upperStart[2]+.022,upperStart[4]],[lastTread[2],lastHeight],[ez+.02,level],
  ]);

  for (const [room,x,z] of [['room-one',7.99,.83],['room-two',11.27,.84]]) {
    part(room+'-bed','Giường minh họa',room,'Furniture','Joinery','furniture',x,z,x+2.1,z+1.55,.015,.35);
    part(room+'-mattress','Nệm',room,'Furniture','Linen','furniture',x+.06,z+.05,x+2.04,z+1.5,.35,.51);
    part(room+'-blanket','Chăn',room,'Furniture','Textile','furniture',x+.8,z+.06,x+2.03,z+1.49,.51,.55);
    for (const [index,pillow] of [.16,.85].entries()) {
      part(room+'-pillow-'+index,'Gối',room,'Furniture','Linen','furniture',
        x+.15,z+pillow,x+.61,z+pillow+.53,.51,.59);
    }
  }
  part('altar','Bàn thờ minh họa','worship','Furniture','Joinery','furniture',1.8,3.58,3.29,4,.015,.92);
  part('front-plant-bed','Bồn hoa ngoài ban công','balcony','Planting','Balcony cream','furniture',-1.145,.35,-.79,3.91,.012,.26);
  part('front-plant-soil','Đất trồng','balcony','Planting','Planter soil','furniture',-1.11,.39,-.83,3.87,.26,.273);
  for (const [index,z] of [.63,1.12,1.62,2.12,2.66,3.17,3.63].entries()) {
    part('front-plant-'+index,'Tán lá bồn hoa ngoài ban công','balcony','Planting',
      index%2?'Plant light':'Plant dark','furniture',-1.105,z-.18,-.83,z+.18,.273,.58);
    house.components.at(-1).shape = 'ellipsoid';
    for (const [petal,dx,dz] of [[0,0,-.064],[1,.064,.034],[2,-.064,.034]]) {
      part('front-flower-'+index+'-'+petal,'Cụm hoa ban công','balcony','Planting',
        index%2?'Flower white':'Flower pink','furniture',-.968+dx-.046,z+dz-.048,-.968+dx+.046,z+dz+.048,.53,.65);
      house.components.at(-1).shape = 'ellipsoid';
    }
  }
  function fixture(id,name,material,bounds,bottom,top,shape='box') {
    part('wc-'+id,name,'wc','Fixtures',material,'furniture',...bounds,bottom,top);
    house.components.at(-1).shape = shape;
  }
  fixture('vanity','Tủ chậu rửa','Joinery',[14.43,3.48,14.83,4.14],.13,.80);
  fixture('sink','Chậu rửa','WC ceramic',[14.40,3.46,14.84,4.16],.80,.88);
  fixture('sink-basin','Lòng chậu rửa','WC tile',[14.48,3.58,14.71,4.03],.875,.884,'ellipsoid');
  fixture('tap','Vòi chậu rửa','Stair trim',[14.71,3.77,14.77,3.84],.88,1.04,'cylinder');
  fixture('mirror','Gương chậu rửa','Window',[14.82,3.49,14.848,4.13],1.18,1.9);
  fixture('toilet-tank','Két nước','WC ceramic',[14.63,2.17,14.82,2.55],.37,.78);
  fixture('toilet-bowl','Bồn cầu','WC ceramic',[14.29,2.16,14.72,2.56],.015,.44,'ellipsoid');
  fixture('shower-screen','Vách kính khu tắm','WC glass',[14.29,1.22,14.84,1.24],.013,1.95);
  part('wc-shower-tray','Sàn khu tắm','wc','Fixtures','WC tile','slab',13.65,.17,14.83,1.21,.012,.035);
  fixture('shower-riser','Thanh sen','Stair trim',[14.77,.59,14.83,.65],.94,2.02,'cylinder');
  const walkSurfaces = [existing.components.find(part=>part.name==='Ground floor slab'),...groundTreads,
    ...house.components.filter(part=>part.id.startsWith('floor-') || ['finish-balcony',connector].includes(part.id))]
    .map(part=>{
      const bounds = [...part.bounds];
      if (part.kind==='slab' && part.id!=='finish-balcony') bounds[4] = part.storey==='upper'?level:ground.level;
      return bounds;
    });
  const firstTread = lowerStart;
  const stairEntry = [(firstTread[0]+firstTread[3])/2,ground.level,firstTread[5]+.48];
  const stairExit = [(returnX+returnEndX)/2,level,ez+.48];
  return {house:validateHouse(house),stairBounds:[...stair.bounds],balconyDepth,walkSurfaces,stairEntry,stairExit};
}
