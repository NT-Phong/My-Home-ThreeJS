import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { validateHouse, measurement, summary, dimensions, renovationParts, validateOffset,
  parseWorkspace, createWorkspace, roomAt, rotateBoundsY } from '../src/domain/house.js';
import { moveOnFloor, moveOnStairs, canStand, obstaclesFor } from '../src/engine/navigation.js';
import { planePosition, projectSection } from '../src/domain/sections.js';
import { assemblyEntity, validatePlacement } from '../src/domain/house.js';
import { cameraTravel } from '../src/engine/navigation.js';
import { createUpperFloor } from '../src/domain/upper-floor.js';
import { groundFacade } from '../src/domain/facade.js';
import { createSite } from '../src/domain/site.js';
import { createInterior } from '../src/domain/interior.js';

const load = file => JSON.parse(readFileSync(new URL('../data/'+file,import.meta.url),'utf8'));
const house = load('house.json');

test('tầng 2 đề xuất bám ô thang tầng trệt và để hở sàn đúng vị trí',()=>{
  const original = structuredClone(house);
  const concept = createUpperFloor(house);
  assert.deepEqual(house,original);
  assert.equal(createUpperFloor(load('sample.json')),null);
  assert.deepEqual(concept.house.storeys[0].footprint,[15,5.4]);
  assert.equal(concept.house.storeys[0].height,house.storeys[0].height);
  const [upper] = concept.house.storeys;
  const covering = concept.house.components.filter(part=>part.layer==='Roof');
  assert.deepEqual(covering.map(part=>part.kind),['ceiling','roof']);
  const [ceiling,roof] = covering;
  assert.equal(ceiling.material,'Gypsum ceiling');
  const groundCeilings = house.components.filter(part=>part.layer==='Ceiling');
  assert.equal(groundCeilings.length,5);
  assert.ok(groundCeilings.every(part=>part.material===ceiling.material && part.bounds[1]===house.storeys[0].height));
  assert.deepEqual(concept.house.materials[ceiling.material],house.materials[ceiling.material]);
  assert.deepEqual(ceiling.bounds.slice(0,3),[0,upper.level+upper.height,0]);
  assert.deepEqual(ceiling.bounds.slice(3),[15,roof.bounds[1],5.4]);
  assert.equal(concept.house.overview.photo,'lau-2-new.jpg');
  assert.deepEqual(concept.house.rooms.map(room=>room.id),
    ['balcony','worship','stair-void','room-one','room-two','wc','hall']);
  const worship = concept.house.rooms.find(room=>room.id==='worship');
  assert.equal(worship.bounds[2]-worship.bounds[0],4.5);
  assert.ok(concept.house.components.filter(part=>part.layer==='Planting').every(part=>part.room==='balcony' && part.bounds[3]<0));
  const sideWindows = model=>model.openings.filter(opening=>opening.kind==='window' && opening.axis==='x' && opening.offset>4.9);
  assert.deepEqual(sideWindows(concept.house).map(({start,end,sill,head})=>[start,end,sill,head]),
    sideWindows(house).map(({start,end,sill,head})=>[start,end,sill,head]));
  const stair = house.rooms.find(room=>room.id==='stair');
  assert.deepEqual(concept.stairBounds,stair.bounds);
  const [sx,sz,ex,ez] = concept.stairBounds;
  for (const part of concept.house.components) {
    assert.equal(part.state,'proposed');
    if (part.kind!=='slab') continue;
    const [x0,,z0,x1,,z1] = part.bounds;
    assert.ok(x1<=sx || x0>=ex || z1<=sz || z0>=ez,part.id+' lấn ô thang');
  }
  const hall = concept.house.rooms.find(room=>room.id==='hall');
  const rear = concept.house.openings.find(opening=>opening.id.startsWith('wc-wall'));
  assert.ok(rear.offset>ex && rear.start>=hall.bounds[1] && rear.end<=hall.bounds[3]);
});

test('hành lang lầu 2 nối chiếu tới với ban công, hai phòng ngủ và WC',()=>{
  const concept = createUpperFloor(house);
  const interior = createInterior(house,concept);
  const upper = concept.house;
  const closed = [...upper.components.filter(part=>!['Furniture','Facade leaves'].includes(part.layer)),...interior.upperParts]
    .filter(part=>['wall','door','window','stair','furniture'].includes(part.kind));
  const hinges = new Map(upper.openings.filter(opening=>opening.swing).map(({swing})=>[swing.assembly,swing]));
  assert.equal(hinges.size,4);
  const obstacles = closed.map(part=>{
    const hinge = hinges.get(part.assembly);
    return hinge ? {...part,bounds:rotateBoundsY(part.bounds,hinge.pivot,hinge.openAngle)} : part;
  });
  const move = (position,x,z)=>moveOnStairs(position,x,z,concept.walkSurfaces,obstacles,1.65);
  const [exitX,floor,exitZ] = concept.stairExit;
  const hallZ = 4.69;
  const exit = move(concept.stairExit,0,hallZ-exitZ);
  const roomAtPoint = position=>roomAt(upper.rooms,position[0],position[2])?.id;
  const balcony = move(exit,-exitX-.49,0);
  assert.equal(roomAtPoint(balcony),'balcony');
  assert.equal(balcony[1],floor+.012);
  const worshipDoor = move(exit,4.21-exitX,0);
  assert.equal(roomAtPoint(move(worshipDoor,0,-1.46)),'worship');
  assert.equal(roomAtPoint(moveOnStairs(worshipDoor,0,-1.46,concept.walkSurfaces,closed,1.65)),'hall');
  for (const [id,x] of [['room-one',8.1],['room-two',11.37]]) {
    const doorway = move(exit,x-exitX,0);
    const bedroom = move(doorway,0,-1.46);
    assert.equal(roomAtPoint(bedroom),id);
    assert.equal(bedroom[1],floor);
    assert.equal(roomAtPoint(moveOnStairs(doorway,0,-1.46,concept.walkSurfaces,closed,1.65)),'hall');
  }
  const wc = move(exit,14.02-exitX,0);
  assert.equal(roomAtPoint(wc),'wc');
  assert.equal(roomAtPoint(moveOnStairs(exit,14.02-exitX,0,concept.walkSurfaces,closed,1.65)),'hall');
  const shower = move(wc,0,-3.81);
  assert.equal(shower[1],floor);
  assert.ok(shower[2]<1.22,'đi qua vách sen trên phần sàn chừa lối');
});

test('đi hai vế thang và bậc nối lên lầu, rồi trở lại cùng chân thang',()=>{
  const concept = createUpperFloor(house);
  const obstacles = [...house.components,...concept.house.components]
    .filter(part=>['wall','door','window','stair','furniture'].includes(part.kind));
  const move = (position,x,z)=>moveOnStairs(position,x,z,concept.walkSurfaces,obstacles,1.65);
  const [startX,,startZ] = concept.stairEntry;
  const [endX,floor,endZ] = concept.stairExit;
  const landingZ = .68;
  const landing = move(concept.stairEntry,0,landingZ-startZ);
  assert.equal(landing[1],1.44);
  const turn = move(landing,endX-startX,0);
  const upstairs = move(turn,0,endZ-landingZ);
  assert.equal(upstairs[1],floor);
  assert.equal(move(concept.stairEntry,endX-startX,0)[1],0,'đi bên dưới ô chờ không đổi tầng');
  const down = move(upstairs,0,landingZ-endZ);
  assert.equal(down[1],1.44);
  const returnGround = move(move(down,startX-endX,0),0,startZ-landingZ);
  assert.equal(returnGround[1],0);
});

test('kính ô thang có vật cản và chừa lối lên tầng 2',()=>{
  const concept = createUpperFloor(house);
  const upper = concept.house;
  const floor = upper.storeys[0].level;
  const glass = upper.components.filter(part=>part.material==='Stair glass');
  assert.ok(glass.length>3 && upper.materials['Stair glass'].opacity<1);
  assert.ok(glass.every(part=>part.kind==='wall' && part.room==='stair-void'));
  const blockers = obstaclesFor(glass,floor+1.65,floor);
  const panel = glass[0].bounds;
  assert.equal(canStand((panel[0]+panel[3])/2,(panel[2]+panel[5])/2,blockers,[15,5.4]),false);
  const [exitX,,exitZ] = concept.stairExit;
  assert.equal(canStand(exitX,exitZ,blockers,[15,5.4]),true);
  const lower = glass.filter(part=>part.id.startsWith('stair-flight-lower-'));
  const higher = glass.filter(part=>part.id.startsWith('stair-flight-upper-'));
  const [entryX] = concept.stairEntry;
  assert.ok(lower.some(part=>part.transform.rise<0));
  assert.ok(higher.some(part=>part.transform.rise>0));
  assert.ok(lower.every(part=>part.transform.center[0]>entryX && part.bounds[2]>1.04));
  assert.ok(higher.every(part=>part.transform.center[0]<exitX && part.bounds[2]>1.04));
  for (const flight of [lower,higher]) {
    const example = flight.find(part=>Math.abs(part.transform.rise)>.1);
    const {center:[x,y,z]} = example.transform;
    const solid = obstaclesFor(flight,y+.9,y-.74);
    assert.equal(canStand(x,z,solid,[15,5.4]),false);
  }
  assert.ok(upper.components.some(part=>part.id==='balcony-front-0' && part.material==='Facade metal'));
});

test('nội thất Việt tách hiện trạng, nằm trong phòng và chừa trục đi chính',()=>{
  const before = JSON.stringify(house);
  const upper = createUpperFloor(house);
  const interior = createInterior(house,upper);
  const ids = new Set();
  for (const [parts,rooms] of [[interior.groundParts,house.rooms],[interior.upperParts,upper.house.rooms]]) {
    for (const part of parts) {
      const [x0,,z0,x1,,z1] = part.bounds;
      const [left,front,right,back] = rooms.find(room=>room.id===part.room).bounds;
      assert.ok(x0>=left && x1<=right && z0>=front && z1<=back,part.id);
      assert.equal(part.state,'proposed');
      assert.ok(!ids.has(part.id),part.id);
      ids.add(part.id);
    }
  }
  assert.equal(JSON.stringify(house),before);
  const blockers = [...house.components,...interior.groundParts]
    .filter(part=>['wall','door','window','stair','furniture'].includes(part.kind));
  const move = (position,x,z)=>moveOnStairs(position,x,z,upper.walkSurfaces,blockers,1.65);
  const towardStair = move(move([.56,0,2.66],3.4,0),0,2.05);
  const toKitchen = move(towardStair,9.8,0);
  assert.ok(towardStair[2]>4.6 && toKitchen[0]>13);
});

test('cửa mẫu khớp ô mặt tiền và cửa ban công vẫn đi qua được trong mô phỏng',()=>{
  const entry = house.openings.find(item=>item.id==='front-entry');
  const original = JSON.stringify(house);
  const proposal = groundFacade(house);
  assert.ok(proposal.some(part=>part.id.endsWith('transom-glass-0')));
  assert.ok(proposal.some(part=>part.material==='Facade bronze'));
  assert.ok(proposal.every(({bounds:[,y,z,,top,edge]})=>y>=entry.sill && top<=entry.head && z>=entry.start && edge<=entry.end));
  const upper = createUpperFloor(house);
  const floor = upper.house.storeys[0].level;
  const solids = upper.house.components.filter(part=>part.layer!=='Facade leaves' &&
    ['wall','door','window','furniture','stair'].includes(part.kind));
  const balcony = moveOnStairs([.7,floor,4.69],-1.19,0,upper.walkSurfaces,solids,1.65);
  assert.ok(balcony[0]<-.44 && balcony[1]>3.39);
  assert.equal(JSON.stringify(house),original);
});

test('sân và lối hông nối với nhà và đất phía sau, hàng rào ở bên trái',()=>{
  const [length,width] = house.storeys[0].footprint;
  const site = createSite(house);
  const upper = createUpperFloor(house);
  const fence = site.parts.find(part=>part.id==='site-fence-run');
  assert.ok(fence.bounds[0]<0 && fence.bounds[3]>length && fence.bounds[5]<0);
  assert.ok(site.parts.find(part=>part.id==='site-canopy-cover').bounds[0]<-4);
  assert.equal(site.areas[1].bounds[1],width);
  assert.equal(createSite(load('sample.json')),null);
  const solids = [...house.components,...site.parts].filter(part=>['wall','door','window','stair','furniture'].includes(part.kind));
  const surfaces = [...upper.walkSurfaces,...site.walkSurfaces];
  const frontToLiving = moveOnStairs(site.areas[0].point,7,0,surfaces,solids,1.65);
  const sideToBack = moveOnStairs(site.areas[1].point,length+2,0,surfaces,solids,1.65);
  assert.ok(frontToLiving[0]>2 && frontToLiving[1]===0);
  assert.ok(sideToBack[0]>length+1 && sideToBack[2]>width);
});

test('hiện trạng và nhà mẫu hợp lệ, dùng ID riêng và có đơn vị mét',()=>{
  assert.equal(validateHouse(house).storeys[0].heightState,'estimated');
  const sample = validateHouse(load('sample.json'));
  assert.ok(sample.sample && sample.id!==house.id);
  assert.deepEqual(summary(house).footprint,81);
  assert.equal(summary(house).doors,3);
  assert.equal(roomAt(house.rooms,9,4.7).id,'hall');
});

test('từ chối ID trùng, vật liệu lỗi, ô cửa đảo và hình học suy biến',()=>{
  const variants = [
    h=>h.components.push(h.components[0]),
    h=>h.components[0].material='missing',
    h=>h.openings[0].start=h.openings[0].end,
    h=>h.components[0].bounds[3]=h.components[0].bounds[0],
  ];
  for (const mutate of variants) {
    const model = structuredClone(house);
    mutate(model);
    assert.throws(()=>validateHouse(model));
  }
});

test('đo theo toạ độ hình học, tách ngang và đứng',()=>{
  assert.deepEqual(measurement([0,0,0],[3,12,4]),{distance:13,horizontal:5,vertical:12});
  assert.deepEqual(dimensions({bounds:[4,2,7,5,4,10]}),[1,2,3]);
});

test('dịch tủ chỉ tác động phương án và giữ kích thước cấu kiện',()=>{
  const offset = validateOffset(house,'living-cabinet',[-.4,0,0]);
  const scenario = { id:'alt',name:'Lùi tủ',offsets:{'living-cabinet':offset} };
  const before = house.components.find(c=>c.assembly==='living-cabinet');
  const after = renovationParts(house,scenario).find(c=>c.id===before.id);
  assert.equal(before.state,'estimated');
  assert.equal(after.state,'proposed');
  assert.ok(Math.abs(after.bounds[0]-before.bounds[0]+.4)<1e-8);
  assert.deepEqual(dimensions(after),dimensions(before));
  assert.throws(()=>validateOffset(house,'kitchen-cabinets',offset));
  assert.throws(()=>validateOffset(house,'living-cabinet',[20,0,0]));
  const data = createWorkspace(house.id);
  data.scenarios.push(scenario);
  assert.deepEqual(parseWorkspace(JSON.stringify(data),house),data);
  data.houseId = 'another-house';
  assert.throws(()=>parseWorkspace(JSON.stringify(data),house));
});

test('đi bộ không xuyên vách mỏng khi bước dài, vẫn đi qua đoạn hở',()=>{
  const wall = { kind:'wall',bounds:[2,0,0,2.10,3,2] };
  const obstacles = obstaclesFor([wall],1.65,0);
  const stopped = moveOnFloor([1,1],3,0,obstacles,[6,4]);
  assert.ok(stopped[0]<2 && stopped[0]>1.65);
  assert.equal(canStand(2.08,1,obstacles,[6,4]),false);
  const clear = moveOnFloor([1,2.6],3,0,obstacles,[6,4]);
  assert.ok(Math.abs(clear[0]-4)<1e-8);
});

test('cánh cửa quay quanh đúng bản lề, hộp va chạm chuyển từ mở sang đóng',()=>{
  const swing = house.openings.find(o=>o.id==='bedroom-door').swing;
  const leaf = house.components.find(c=>c.name==='Open door leaf');
  const closed = rotateBoundsY(leaf.bounds,swing.pivot,swing.closedAngle);
  assert.ok(closed[3]-closed[0]>.75);
  assert.ok(closed[5]-closed[2]<.05);
  assert.equal(canStand(7.91,4.14,[{bounds:closed}],[15,5.4]),false);
  assert.equal(canStand(7.91,4.14,[leaf],[15,5.4]),true);
});

test('vị trí cắt theo X/Z dùng đúng kích thước tầng và Y dùng đúng mốc sàn',()=>{
  const storey = { ...house.storeys[0], level:2 };
  assert.equal(planePosition(storey,'x',40),6);
  assert.equal(planePosition(storey,'z',50),2.7);
  assert.equal(planePosition(storey,'y',50),3.6);
  assert.equal(planePosition(storey,'x',120),15);
  assert.throws(()=>planePosition(storey,'x',NaN));
});

test('bản cắt chiếu đúng phía giữ lại và bỏ hình ngoài lớp cắt',()=>{
  const storey = { ...house.storeys[0], level:2 };
  const part = (id,bounds,kind='wall')=>({ id,bounds,kind,storey:storey.id,shape:'box',state:'estimated' });
  const touching = [
    part('kept',[1,2,.2,2,3,.4]),
    part('removed',[2,2,.2,3,3,.4]),
    part('slab',[0,1.9,0,3,2,1],'slab'),
    part('furniture',[1,2,0,3,3,1],'furniture'),
  ];
  const across = projectSection(storey,touching,'x',2);
  assert.equal(across.span,5.4);
  assert.ok(Math.abs(across.below+.1)<1e-8);
  assert.deepEqual(across.face.find(p=>p.id==='kept'),{
    id:'kept',kind:'wall',state:'estimated',left:.2,right:.4,bottom:0,top:1,
  });
  assert.deepEqual(across.face.map(p=>p.id),['kept','slab']);
  const along = projectSection(storey,touching,'z',.3);
  assert.equal(along.span,15);
  assert.deepEqual(along.face.filter(p=>p.kind==='wall').map(p=>[p.left,p.right]),[[1,2],[2,3]]);
  assert.throws(()=>projectSection(storey,touching,'z',8));
});

test('gom tủ theo ID assembly, giữ ID và ảnh gốc của từng mảnh',()=>{
  const entity = assemblyEntity(house,house.components,'living-cabinet');
  assert.equal(entity.components.length,40);
  assert.equal(entity.room,'living');
  assert.deepEqual(entity.sources,['phong-khach.jpg']);
  assert.ok(entity.components.every(part=>part.assembly===entity.id));
});

test('xoay tủ chỉ đổi phương án, chặn va chạm và đọc lại được bản lưu có góc xoay',()=>{
  const id = 'living-cabinet';
  const change = validatePlacement(house,id,[-.70,0,0],Math.PI/4);
  const entity = assemblyEntity(house,renovationParts(house,change),id);
  assert.equal(entity.components.length,40);
  assert.ok(entity.components.every(p=>p.state==='proposed' && p.transform.angle===Math.PI/4 && p.footprint.length===4));
  assert.ok(house.components.every(p=>p.state==='estimated' && !p.transform));
  assert.throws(()=>validatePlacement(house,id,[.2,0,0],0),/vượt khỏi phòng/);
  const obstructed = structuredClone(house);
  const part = obstructed.components.find(p=>p.assembly===id);
  obstructed.components.push({...part,id:'blocker',assembly:null,kind:'furniture',bounds:[3.45,0,1.25,4.4,1.15,2.5]});
  assert.throws(()=>validatePlacement(obstructed,id,[-.70,0,0],Math.PI/4),/chồng lên/);
  const saved = createWorkspace(house.id);
  saved.scenarios.push({id:'rotate',name:'Tủ xoay',...change});
  assert.equal(parseWorkspace(JSON.stringify(saved),house).scenarios[0].rotations[id],Math.PI/4);
  saved.issues.push({id:'group-note',component:id,title:'Đo lại khung tủ'});
  assert.equal(parseWorkspace(JSON.stringify(saved),house).issues[0].component,id);
});

test('camera co lại trước vách, qua được phần mở và xét cả cao độ',()=>{
  const wall = {bounds:[1.1,0,2,1.2,2.6,4]};
  const throughWall = cameraTravel([.5,1.6,2.5],[2,1.8,2.5],[wall]);
  assert.ok(throughWall>.25 && throughWall<.33);
  assert.equal(cameraTravel([.5,1.6,1.6],[2,1.8,1.6],[wall]),1);
  assert.equal(cameraTravel([.5,2.9,2.5],[2,2.9,2.5],[wall]),1);
  assert.equal(cameraTravel([1.11,1.6,2.5],[2,1.6,2.5],[wall]),0);
});
