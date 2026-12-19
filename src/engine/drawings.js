import { planePosition, projectSection, sectionAxes } from '../domain/sections.js';
import { rotatePointY } from '../domain/house.js';

const XML = 'http://www.w3.org/2000/svg';
const ns = (name, attributes = {}, text) => {
  const node = document.createElementNS(XML, name);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  if (text !== undefined) node.textContent = text;
  return node;
};

export function drawFloor(house, parts, { sheet = false, onRoom, section, site } = {}) {
  const [length,width] = house.storeys[0].footprint;
  const left = sheet ? -1.15 : -.25;
  const top = sheet ? -1.95 : -.25;
  const [sx,sz,ex,ez] = site?.bounds ?? [left,top,length-left,width+(sheet?1.25:.25)];
  const svg = ns('svg', { viewBox: [sx,sz,ex-sx,ez-sz].join(' '),
    role: 'img', 'aria-label': site?'Sơ đồ sân và lối hông':'Mặt bằng tầng trệt' });
  svg.append(ns('rect', { x:sx,y:sz,width:ex-sx,height:ez-sz,fill:site?'#b6bd9e':'#f7f5ee' }));
  if (site) {
    for (const area of site.areas) {
      const [x,z,x1,z1] = area.bounds;
      const group = ns('g',{'data-site-area':area.id});
      group.append(ns('rect',{x,y:z,width:x1-x,height:z1-z,fill:area.id==='backyard'?'#cbc1a4':'#e2dfd1'}));
      const [px,,pz] = area.point;
      if (onRoom) {
        group.setAttribute('role','button');
        group.setAttribute('aria-label',area.name);
        group.setAttribute('tabindex','0');
        group.append(ns('circle',{cx:px,cy:pz,r:.24,fill:'#6c7958'}));
        group.addEventListener('click',()=>onRoom(area));
        group.addEventListener('keydown',event=>{
          if (event.key==='Enter' || event.key===' ') { event.preventDefault(); onRoom(area); }
        });
      }
      svg.append(group);
    }
    svg.append(ns('line',{x1:sx,y1:sz+.08,x2:ex,y2:sz+.08,stroke:'#5b6b5c','stroke-width':.12}));
  }
  svg.append(ns('rect', { width:length,height:width,fill:'#e8e9de',stroke:'#7b8878','stroke-width':.025 }));
  if (sheet) {
    svg.append(ns('text',{x:0,y:-1.15,'font-family':'sans-serif','font-size':.36,fill:'#26362b'},house.name + ' · Mặt bằng tầng trệt'));
    svg.append(ns('text',{x:0,y:-.62,'font-family':'sans-serif','font-size':.22,fill:'#505e52'},
      house.sample ? 'Dữ liệu minh họa' : 'Dữ liệu tham chiếu và ước lượng · Kiểm tra tại hiện trường'));
    for (const [x1,y1,x2,y2] of [[0,width+.4,length,width+.4],[-.35,0,-.35,width]]) {
      svg.append(ns('line',{x1,y1,x2,y2,stroke:'#515c50','stroke-width':.018}));
      svg.append(ns('circle',{cx:x1,cy:y1,r:.035,fill:'#515c50'}),ns('circle',{cx:x2,cy:y2,r:.035,fill:'#515c50'}));
    }
    svg.append(ns('text',{x:length/2,y:width+.75,'text-anchor':'middle','font-size':.23,fill:'#26362b'},length + ' m'));
    svg.append(ns('text',{x:-.53,y:width/2,'text-anchor':'middle','font-size':.20,fill:'#26362b',
      transform:'rotate(-90 -.53 '+width/2+')'},width + ' m'));
  }
  for (const c of parts) {
    const [x0,y0,z0,x1,y1,z1] = c.bounds;
    if (c.kind === 'furniture' && c.assembly && y0 < .16) {
      const fill = c.state==='proposed'?'#b76d39':'#a38a70';
      svg.append(c.footprint
        ? ns('polygon',{points:c.footprint.map(point=>point.join(',')).join(' '),fill,opacity:.52})
        : ns('rect',{x:x0,y:z0,width:x1-x0,height:z1-z0,fill,opacity:.52}));
    }
    if (c.kind==='stair' && (c.name==='Stone nosing' || c.name==='Turn landing')) {
      svg.append(ns('rect',{x:x0,y:z0,width:x1-x0,height:z1-z0,fill:'#c6c9bb',
        stroke:'#637164','stroke-width':.017,'stroke-dasharray':y1>1.48?'.07 .04':'none'}));
    }
    if (c.kind !== 'wall' || y0 > 1.48 || y1 <= 1.48) continue;
    svg.append(ns('rect',{x:x0,y:z0,width:x1-x0,height:z1-z0,fill:'#5b6e60'}));
  }
  for (const opening of house.openings) {
    const { axis, start, end, offset } = opening;
    const window = opening.kind==='window';
    svg.append(ns('line',{x1:axis==='x'?start:offset,y1:axis==='x'?offset:start,
      x2:axis==='x'?end:offset,y2:axis==='x'?offset:end,stroke:window?'#507d91':'#8b8d7e',
      'stroke-width':window?.047:.022,'stroke-dasharray':window?'none':'.08 .06'}));
    if (opening.swing && Math.abs(opening.swing.closedAngle+Math.PI/2)<.001) {
      const [x,,z] = opening.swing.pivot;
      const leaf = parts.find(c=>c.assembly===opening.swing.assembly && c.name==='Open door leaf');
      if (leaf) {
        const radius = z-leaf.bounds[2];
        svg.append(ns('path',{d:'M '+x+' '+z+' v '+(-radius)+' a '+radius+' '+radius+' 0 0 1 '+radius+' '+radius,
          fill:'none',stroke:'#647468','stroke-width':.025}));
      }
    }
  }
  for (const room of house.rooms) {
    const [x,,z] = room.pin;
    const label = ns('g',{});
    if (onRoom) {
      label.append(ns('circle',{cx:x,cy:z,r:.30,fill:'#3d5547'}));
      label.append(ns('text',{x,y:z+.095,'text-anchor':'middle','font-size':.29,fill:'#fff'},room.number));
      label.append(ns('title',{},room.name));
      label.setAttribute('tabindex','0');
      label.setAttribute('role','button');
      label.setAttribute('aria-label',room.name);
      label.addEventListener('click',()=>onRoom(room));
      label.addEventListener('keydown',event=>{
        if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onRoom(room); }
      });
    } else {
      label.append(ns('text',{x,y:z,'text-anchor':'middle','font-family':'sans-serif','font-size':.24,fill:'#26362b',
        'paint-order':'stroke','stroke':'#e8e9de','stroke-width':.045},room.id==='stair'?'Khoang thang':room.name));
    }
    svg.append(label);
  }
  if (section) {
    const { axis, position } = section;
    const transverse = axis === 'x';
    const [x1, y1, x2, y2] = transverse ? [position,.12,position,width-.12] : [.12,position,length-.12,position];
    svg.append(ns('line',{x1,y1,x2,y2,stroke:'#a2512a','stroke-width':.06,'stroke-dasharray':'.15 .10'}));
    for (const [x,y] of [[x1,y1],[x2,y2]]) {
      svg.append(ns('circle',{cx:x,cy:y,r:.12,fill:'#a2512a'}));
    }
    svg.setAttribute('aria-label', 'Sơ đồ vị trí ' + sectionAxes[axis].title.toLowerCase());
  }
  return svg;
}

const metres = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 });

export function drawUpperFloor(concept, onRoom) {
  const {house,stairBounds,balconyDepth,stairEntry,stairExit} = concept;
  const {footprint:[length,width],level} = house.storeys[0];
  const svg = ns('svg',{viewBox:[-balconyDepth-.7,-1.8,length+balconyDepth+1.65,width+3.15].join(' '),
    role:onRoom?'group':'img','aria-label':'Mặt bằng phương án tầng 2','font-family':'system-ui, sans-serif'});
  const defs = ns('defs');
  const hatch = ns('pattern',{id:'upper-stair-hatch',width:.22,height:.22,patternUnits:'userSpaceOnUse',patternTransform:'rotate(45)'});
  hatch.append(ns('rect',{width:.22,height:.22,fill:'#f1e4d4'}),ns('path',{d:'M0 0v.22',stroke:'#bc8c6d','stroke-width':.042}));
  defs.append(hatch);
  svg.append(defs);
  svg.append(ns('rect',{x:0,y:0,width:length,height:width,fill:'#e3dbc8',stroke:'#7d8071','stroke-width':.035}));
  const fills = {balcony:'#dce4d7',worship:'#ebdac0','room-one':'#ebdac0','room-two':'#ebdac0',
    wc:'#d5e2df',hall:'#faf6ea','stair-void':'url(#upper-stair-hatch)'};
  for (const room of house.rooms) {
    const [x0,z0,x1,z1] = room.bounds;
    svg.append(ns('rect',{x:x0,y:z0,width:x1-x0,height:z1-z0,fill:fills[room.id]??'#f1eee4'}));
  }
  for (const part of house.components) {
    const [x0,y0,z0,x1,y1,z1] = part.bounds;
    if (['Shell','Interior'].includes(part.layer) && y0<level+1.12 && y1>level+1.12) {
      svg.append(ns('rect',{x:x0,y:z0,width:x1-x0,height:z1-z0,fill:part.kind==='window'?'#83a5ab':'#5b6559'}));
    }
    if (part.layer==='Guard' && part.room==='balcony' && part.id.endsWith('-rail') && y0>level+.8) {
      svg.append(ns('rect',{x:x0,y:z0,width:x1-x0,height:z1-z0,fill:'#454f51'}));
    }
    if (['Furniture','Vietnamese interior','Planting','Fixtures'].includes(part.layer) || part.id==='planter-stone') {
      svg.append(ns('rect',{x:x0,y:z0,width:x1-x0,height:z1-z0,rx:.045,
        fill:house.materials[part.material].color,stroke:'#8f8778','stroke-width':.024}));
    }
    if (part.id==='finish-balcony-recess') {
      svg.append(ns('rect',{x:x0,y:z0,width:x1-x0,height:z1-z0,fill:fills.balcony}));
    }
  }
  for (const opening of house.openings) {
    const {axis,offset,start,end,kind} = opening;
    const [x1,y1,x2,y2] = axis==='x' ? [start,offset,end,offset] : [offset,start,offset,end];
    svg.append(ns('line',{x1,y1,x2,y2,stroke:kind==='window'?'#6698a3':'#966b49',
      'stroke-width':kind==='window'?.07:.037,'stroke-dasharray':kind==='door'?'.12 .07':'none'}));
    if (opening.swing) {
      const {pivot,openAngle} = opening.swing;
      const [x,y,z] = pivot;
      const closedTip = axis==='x' ? [end-.036,y,z] : [x,y,start+.036];
      const [openX,,openZ] = rotatePointY(closedTip,pivot,openAngle);
      const radius = Math.hypot(closedTip[0]-x,closedTip[2]-z);
      const sweep = openAngle>0 ? 0 : 1;
      const path = `M${x} ${z} L${openX} ${openZ} M${closedTip[0]} ${closedTip[2]} A${radius} ${radius} 0 0 ${sweep} ${openX} ${openZ}`;
      svg.append(ns('path',{d:path,fill:'none',stroke:'#795d45','stroke-width':.033,'data-door-swing':opening.id}));
    }
  }
  const [sx,sz,ex,ez] = stairBounds;
  svg.append(ns('rect',{x:sx,y:sz,width:ex-sx,height:ez-sz,fill:'none',stroke:'#ae643c','stroke-width':.055}));
  const [entryX] = stairEntry, [exitX] = stairExit;
  const landingZ = sz+.53, endZ = ez+.23;
  svg.append(ns('path',{d:`M${entryX} ${ez-.22} V${landingZ} H${exitX} V${endZ}
    m-.12 -.16 l.12 .16 .12 -.16`,fill:'none',stroke:'#814626','stroke-width':.055,
    'aria-label':'Đường lên tầng 2 qua chiếu nghỉ'}));
  svg.append(ns('text',{x:length/2,y:-.84,'text-anchor':'middle','font-size':.25,fill:'#814626'},
    'Phòng 1 và Phòng 2 ghi 4 × 5 m trên bản vẽ tay'));
  svg.append(ns('text',{x:0,y:-.88,'font-size':.26,fill:'#586553'},'Mặt tiền'));
  svg.append(ns('text',{x:length,y:-.88,'text-anchor':'end','font-size':.26,fill:'#586553'},'Phía sau'));
  svg.append(ns('path',{d:`M0 ${width+.46}H${length} M0 ${width+.32}v.28 M${length} ${width+.32}v.28
    M${length+.42} 0v${width} M${length+.28} 0h.28 M${length+.28} ${width}h.28`,
    fill:'none',stroke:'#6a7262','stroke-width':.03}));
  svg.append(ns('text',{x:length/2,y:width+.79,'text-anchor':'middle','font-size':.27,fill:'#374738'},metres.format(length)+' m'));
  svg.append(ns('text',{x:length+.61,y:width/2,transform:`rotate(-90 ${length+.61} ${width/2})`,
    'text-anchor':'middle','font-size':.27,fill:'#374738'},metres.format(width)+' m'));
  for (const room of house.rooms) {
    const [x0,z0,x1,z1] = room.bounds;
    const x = (x0+x1)/2, z = (z0+z1)/2;
    const group = ns('g',{'data-upper-room':room.id});
    group.append(ns('rect',{x:x0+.05,y:z0+.05,width:x1-x0-.1,height:z1-z0-.1,fill:'transparent',stroke:'transparent','stroke-width':.065}));
    const labelY = ['room-one','room-two'].includes(room.id) ? z1-.72 : z+.08;
    const label = ns('text',{x,y:labelY,'text-anchor':'middle','font-size':.28,'font-weight':640,fill:'#2d4035',
      stroke:'#f7f2e8','stroke-width':.08,'paint-order':'stroke'},room.short);
    if (room.id==='balcony') label.setAttribute('transform',`rotate(-90 ${x} ${z})`);
    group.append(label);
    if (onRoom) {
      group.setAttribute('tabindex','0');
      group.setAttribute('role','button');
      group.setAttribute('aria-label',room.name);
      group.setAttribute('aria-pressed','false');
      group.addEventListener('click',()=>onRoom(room));
      group.addEventListener('keydown',event=>{
        if (['Enter',' '].includes(event.key)) { event.preventDefault(); onRoom(room); }
      });
    }
    svg.append(group);
  }
  return svg;
}

const sectionInk = '#4d6056';
const cutColours = {
  slab: '#97a298', stair: '#c4b297', wall: 'url(#cut-hatch)',
  door: '#bb9b78', window: '#a4bcc0', ceiling: '#bcc4ba',
};

export function drawBuildingSection(house, parts, axis, percentage) {
  const storey = house.storeys[0];
  const { title } = sectionAxes[axis];
  const position = planePosition(storey, axis, percentage);
  const { span, height, face, below, above } = projectSection(storey, parts, axis, position);
  const pageWidth = Math.max(span + 2.4, 8);
  const plotX = (pageWidth - span) / 2;
  const datumY = 1.82 + above;
  const pageHeight = datumY - below + 1.48;
  const svg = ns('svg',{
    viewBox: [0,0,pageWidth,pageHeight].join(' '),
    role:'img','aria-label':title + ' ' + storey.name.toLocaleLowerCase('vi'),
    'font-family':'system-ui, sans-serif','data-cut-axis':axis,'data-cut-position':position,
  });
  const defs = ns('defs');
  const hatch = ns('pattern',{id:'cut-hatch',width:.12,height:.12,patternUnits:'userSpaceOnUse',patternTransform:'rotate(45)'});
  hatch.append(ns('rect',{width:.12,height:.12,fill:'#d0d7cc'}),ns('path',{d:'M0 0v.12',stroke:'#8c9e91','stroke-width':.017}));
  defs.append(hatch);
  svg.append(defs,ns('rect',{width:pageWidth,height:pageHeight,fill:'#fbfaf5'}));
  const text = (x,y,value,attrs={})=>ns('text',{x,y,fill:'#273b31','font-size':.22,...attrs},value);
  const line = (x1,y1,x2,y2,attrs={})=>ns('line',{x1,y1,x2,y2,stroke:sectionInk,'stroke-width':.018,...attrs});
  const left = plotX;
  const right = plotX + span;
  svg.append(
    text(.55,.56,house.name,{'font-size':.19,'font-weight':700,'letter-spacing':.045}),
    text(.55,1.05,title + ' · ' + storey.name,{'font-size':.36,'font-weight':700}),
    text(.55,1.43,axis.toUpperCase() + ' = ' + metres.format(position) + ' m · ' +
      (house.sample ? 'Dữ liệu minh họa' : 'Bản vẽ tham chiếu từ mô hình ước lượng'),{fill:sectionInk}),
    line(.55,1.61,pageWidth-.55,1.61,{stroke:'#c5cfc6'}),
  );
  for (const part of face) {
    svg.append(ns('rect',{
      'data-part-id':part.id,'data-evidence':part.state,
      x:left+part.left,y:datumY-part.top,width:part.right-part.left,height:part.top-part.bottom,
      fill:cutColours[part.kind],stroke:sectionInk,'stroke-width':.009,
    }));
  }
  if (!face.length) {
    svg.append(text(pageWidth/2,datumY-height/2,'Mặt phẳng chưa giao với cấu kiện.',{'text-anchor':'middle'}));
  }
  svg.append(
    line(left-.28,datumY,right+.19,datumY,{'stroke-dasharray':'.10 .075',stroke:'#a2512a'}),
    text(right+.22,datumY+.065,'±0,00',{'font-size':.17,fill:'#a2512a'}),
  );
  const heightX = left-.35;
  svg.append(
    line(heightX,datumY-height,heightX,datumY),
    line(heightX-.065,datumY-height+.065,heightX+.065,datumY-height-.065),
    line(heightX-.065,datumY+.065,heightX+.065,datumY-.065),
    text(heightX-.11,datumY-height/2,metres.format(height)+' m',{'font-size':.18,'text-anchor':'middle',
      transform:'rotate(-90 '+(heightX-.11)+' '+(datumY-height/2)+')'}),
  );
  const dimensionY = datumY - below + .36;
  svg.append(
    line(left,dimensionY,right,dimensionY),
    line(left,dimensionY-.075,left,dimensionY+.075),line(right,dimensionY-.075,right,dimensionY+.075),
    text((left+right)/2,dimensionY+.28,metres.format(span)+' m',{'text-anchor':'middle'}),
    text(.55,pageHeight-.29,'Mảng tô biểu thị phần hình học giao mặt phẳng cắt.',{'font-size':.17,fill:sectionInk}),
  );
  return { svg, position };
}

export function downloadFile(name, data, mime) {
  const url = URL.createObjectURL(new Blob([data], { type:mime }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
