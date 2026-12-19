const XML = 'http://www.w3.org/2000/svg';
const ns = (name, attributes = {}, text) => {
  const node = document.createElementNS(XML, name);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  if (text !== undefined) node.textContent = text;
  return node;
};

export function drawFloor(house, parts, { sheet = false, onRoom } = {}) {
  const [length,width] = house.storeys[0].footprint;
  const left = sheet ? -1.15 : -.25;
  const top = sheet ? -1.95 : -.25;
  const svg = ns('svg', { viewBox: [left,top,length-left-left,width-top+(sheet ? 1.25 : .25)].join(' '),
    role: 'img', 'aria-label': 'Mặt bằng tầng trệt' });
  svg.append(ns('rect', { x:left,y:top,width:length-left-left,height:width-top+1.25,fill:'#f7f5ee' }));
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
      svg.append(ns('rect',{x:x0,y:z0,width:x1-x0,height:z1-z0,fill:c.state==='proposed'?'#b76d39':'#a38a70', opacity:.52}));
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
  return svg;
}

export function downloadFile(name, data, mime) {
  const url = URL.createObjectURL(new Blob([data], { type:mime }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
