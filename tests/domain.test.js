import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { validateHouse, measurement, summary, dimensions, renovationParts, validateOffset,
  parseWorkspace, createWorkspace, roomAt, rotateBoundsY } from '../src/domain/house.js';
import { moveOnFloor, canStand, obstaclesFor } from '../src/engine/navigation.js';

const load = file => JSON.parse(readFileSync(new URL('../data/'+file,import.meta.url),'utf8'));
const house = load('house.json');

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
