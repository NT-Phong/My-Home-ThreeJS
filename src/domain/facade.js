export const facadeSource = 'mau-mat-tien';
export const facadeMaterials = {
  'Facade metal': {color:'#20282a',roughness:.41,opacity:1},
  'Facade glass': {color:'#6f929d',roughness:.19,opacity:.42},
  'Facade bronze': {color:'#bb8b4e',roughness:.32,opacity:1},
  'Balcony stone': {color:'#4f5452',roughness:.8,opacity:1},
  'Balcony stone light': {color:'#646763',roughness:.81,opacity:1},
  'Balcony cream': {color:'#e8e1d4',roughness:.77,opacity:1},
  'Planter soil': {color:'#594d3e',roughness:.98,opacity:1},
  'Plant dark': {color:'#426044',roughness:.88,opacity:1},
  'Plant light': {color:'#718254',roughness:.85,opacity:1},
};

// A face in the X plane. Opening widths come from the corresponding floor,
// while the stiles, side lights, and transom follow the reference composition.
export function glazedFrontOpening(storey, opening, room, { entry = false, layer = 'Facade' } = {}) {
  const {offset,start,end,sill,head,id} = opening;
  const kind = opening.kind;
  const {level} = storey;
  const parts = [];
  const x = offset-.055;
  const rail = .05;
  const bottom = sill+(kind==='door' ? .035 : rail);
  const divider = head-(entry?.34:.31);
  const middle = (start+end)/2;
  const openForWalk = !entry && kind==='door';
  function part(suffix,name,y0,z0,y1,z1,material='Facade metal',depth=.075,leaf=false) {
    parts.push({
      id:'facade-'+id+'-'+suffix,name,kind,storey:storey.id,room,layer:leaf && openForWalk?'Facade leaves':layer,
      bounds:[x,level+y0,z0,x+depth,level+y1,z1],
      shape:'box',material,state:'proposed',source:facadeSource,assembly:null,
    });
  }
  part('left','Khung nhôm đứng',sill,start,head,start+rail);
  part('right','Khung nhôm đứng',sill,end-rail,head,end);
  part('bottom','Đố dưới',sill,start+rail,bottom,end-rail);
  part('head','Đố trên',head-rail,start+rail,head,end-rail);
  part('transom-bar','Đố ngang ô kính trên',divider-.027,start+rail,divider+.027,end-rail);
  const columns = entry ? [start+rail,start+(end-start)*.21,middle,end-(end-start)*.21,end-rail]
    : [start+rail,middle,end-rail];
  for (const [index,z] of columns.entries()) {
    const next = columns[index+1];
    if (index>0 && next!==undefined) {
      part('mullion-'+index,'Đố đứng',bottom,z-.027,divider-.027,z+.027,'Facade metal',.075,true);
      part('transom-mullion-'+index,'Đố đứng ô kính trên',divider+.027,z-.017,head-rail,z+.017);
    }
    if (next===undefined) break;
    for (const [panel,y0,y1] of [['lower',bottom,divider-.027],['transom',divider+.027,head-rail]]) {
      part(panel+'-glass-'+index,panel==='lower'?'Tấm kính':'Kính ô lấy sáng',
        y0,z+.028,y1,next-.028,'Facade glass',.035,panel==='lower');
    }
  }
  if (kind==='door') {
    for (const [index,side] of [-1,1].entries()) {
      const z = middle+side*.097;
      part('handle-'+index,'Tay nắm cửa',sill+.90,z-.014,sill+1.20,z+.014,
        entry?'Facade bronze':'Facade metal',.112,true);
      if (entry) {
        part('accent-'+index,'Nẹp nhấn màu đồng',divider-.136,z-.047,divider-.105,z+.047,'Facade bronze',.089);
      }
    }
  }
  return parts;
}

export function groundFacade(existing) {
  const opening = existing.openings.find(item=>item.id==='front-entry');
  if (!opening) return [];
  return glazedFrontOpening(existing.storeys[0],opening,'living',{entry:true});
}
