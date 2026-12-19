import { createWorkspace, parseWorkspace, summary, validatePlacement, evidence, assemblyEntity, roomMargins } from './domain/house.js';
import { drawFloor, drawBuildingSection, downloadFile } from './engine/drawings.js';
import { sectionAxes } from './domain/sections.js';

export function wireWorkspace(house, engine) {
  const $ = id => document.getElementById(id);
  const storageKey = 'phong-house/workspace/v1/' + house.id;
  const history = [];
  const future = [];
  let project = createWorkspace(house.id);
  let scenarioId = '';
  let baseline = false;
  const movable = house.assemblies.filter(a=>a.movable);
  const objectSelect = $('scenario-object');
  objectSelect.replaceChildren(...movable.map(a=>new Option(a.name,a.id)));
  let dragEnabled = false;
  try {
    const saved = localStorage.getItem(storageKey);
    if (saved) project = parseWorkspace(saved, house);
  } catch (error) {
    $('save-status').textContent = 'Không đọc được bản lưu: ' + error.message;
  }
  const persist = () => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(project));
      $('save-status').textContent = 'Đã lưu cục bộ trên thiết bị này.';
    } catch (error) { $('save-status').textContent = 'Không ghi được bản lưu: ' + error.message; }
  };
  const activeScenario = () => project.scenarios.find(s => s.id === scenarioId);
  const placementSettings = () => {
    const scenario = activeScenario();
    const id = objectSelect.value;
    return { scenario, id, angle:scenario?.rotations?.[id] ?? 0, offset:scenario?.offsets[id] ?? [0,0,0],
      drag:dragEnabled && !!scenario && !!id && !baseline, snap:$('snap-placement').checked };
  };
  const scenarioSnapshot = scenario=>({offsets:structuredClone(scenario.offsets),rotations:structuredClone(scenario.rotations ?? {})});
  const setOptions = () => {
    const list = $('scenario-list');
    list.replaceChildren(new Option('Hiện trạng', ''), ...project.scenarios.map(s => new Option(s.name,s.id)));
    list.value = scenarioId;
  };
  const renderScenario = () => {
    const {scenario:active,id,offset,angle,drag} = placementSettings();
    $('scenario-form').hidden = !active || !movable.length;
    $('offset-x').value = offset[0];
    $('offset-z').value = offset[2];
    $('offset-angle').value = Number((angle*180/Math.PI).toFixed(2));
    $('drag-placement').setAttribute('aria-pressed',String(drag));
    for (const id of ['offset-x','offset-z','offset-angle','drag-placement']) $(id).disabled = baseline;
    $('compare-scenario').setAttribute('aria-pressed',String(baseline));
    $('compare-scenario').textContent = baseline ? 'Xem phương án' : 'Xem hiện trạng';
    $('undo-scenario').disabled = history.length === 0;
    $('redo-scenario').disabled = future.length === 0;
    $('scenario-result').textContent = active
      ? (baseline ? 'Đang xem hiện trạng.' : 'Đang xem phương án. X ' + offset[0] + ' m, Z ' + offset[2] + ' m, xoay ' + $('offset-angle').value + '°.')
      : 'Tạo phương án để thử vị trí tủ mà giữ riêng mô hình hiện trạng.';
    engine.scenario(baseline ? undefined : active);
    const entity = id && assemblyEntity(house,engine.parts(),id);
    const margins = active && entity && roomMargins(house,entity);
    $('placement-clearance').hidden = !margins;
    if (margins) {
      const formatGap = value=>Math.max(0,value).toLocaleString('vi-VN',{maximumFractionDigits:2})+' m';
      $('placement-clearance').textContent = 'Khoảng hở tới biên phòng theo mô hình · X− '+formatGap(margins[0])
        +' · X+ '+formatGap(margins[1])+' · Z− '+formatGap(margins[2])+' · Z+ '+formatGap(margins[3]);
    }
  };
  function applyPlacement(offset, angle) {
    const {scenario,id} = placementSettings();
    if (!scenario || !id || baseline) return false;
    try {
      const next = validatePlacement(house,id,offset,angle,scenario);
      history.push(scenarioSnapshot(scenario));
      future.length = 0;
      Object.assign(scenario,next);
      persist(); renderScenario();
      return true;
    } catch (error) {
      $('scenario-result').textContent = error.message;
      return false;
    }
  }
  const renderViews = () => {
    $('saved-views').replaceChildren(...project.views.map(view => {
      const button = document.createElement('button');
      button.textContent = view.name;
      button.type = 'button';
      button.addEventListener('click', () => { engine.restoreView(view); $('project-dialog').close(); });
      return button;
    }));
  };
  const renderIssues = (component) => {
    const ids = new Set([component?.id,...(component?.components ?? []).map(part=>part.id)]);
    $('issue-list').replaceChildren(...project.issues.filter(i => ids.has(i.component)).map(issue => {
      const row = document.createElement('p');
      row.className = 'panel-note';
      row.textContent = 'Cần khảo sát · ' + issue.title;
      return row;
    }));
  };
  $('new-scenario').hidden = !movable.length;
  $('new-scenario').addEventListener('submit', event => {
    event.preventDefault();
    const name = $('scenario-name').value.trim();
    if (!name) return;
    project.scenarios.push({ id: crypto.randomUUID(), name, offsets: {} });
    scenarioId = project.scenarios.at(-1).id;
    history.length = future.length = 0;
    baseline = false;
    dragEnabled = false;
    $('scenario-name').value = '';
    persist(); setOptions(); renderScenario();
  });
  $('scenario-list').addEventListener('change', event => {
    scenarioId = event.target.value;
    history.length = future.length = 0;
    baseline = false;
    dragEnabled = false;
    renderScenario();
  });
  $('scenario-form').addEventListener('submit', event => {
    event.preventDefault();
    applyPlacement([$('offset-x').valueAsNumber,0,$('offset-z').valueAsNumber],$('offset-angle').valueAsNumber*Math.PI/180);
  });
  objectSelect.addEventListener('change',renderScenario);
  $('drag-placement').addEventListener('click',()=>{
    dragEnabled = !dragEnabled;
    renderScenario();
    if (dragEnabled) {
      engine.showPlacementPlan();
      $('scenario-result').textContent = 'Kéo tủ trong mặt bằng, thả ở vị trí hợp lệ để lưu.';
    }
  });
  for (const [button,from,to] of [['undo-scenario',history,future],['redo-scenario',future,history]]) {
    $(button).addEventListener('click', () => {
      const scenario = activeScenario();
      if (!scenario || !from.length) return;
      to.push(scenarioSnapshot(scenario));
      Object.assign(scenario,from.pop());
      persist(); renderScenario();
    });
  }
  $('compare-scenario').addEventListener('click', () => { baseline = !baseline; dragEnabled = false; renderScenario(); });

  $('open-project').addEventListener('click', () => $('project-dialog').showModal());
  $('export-project').addEventListener('click', () => downloadFile('phong-house-project.json',JSON.stringify(project,null,2),'application/json'));
  $('export-house').addEventListener('click', () => downloadFile('phong-house-data.json',JSON.stringify(house,null,2),'application/json'));
  $('export-glb').addEventListener('click', async () => {
    $('export-glb').disabled = true;
    try { await engine.exportGLB(); $('save-status').textContent = 'Đã xuất hình học GLB.'; }
    catch (error) { $('save-status').textContent = 'Xuất GLB thất bại: ' + error.message; }
    finally { $('export-glb').disabled = false; }
  });
  $('export-png').addEventListener('click', async () => {
    try { await engine.exportPNG(); $('save-status').textContent = 'Đã xuất ảnh viewport.'; }
    catch (error) { $('save-status').textContent = error.message; }
  });
  $('import-project').addEventListener('click', () => $('project-file').click());
  $('project-file').addEventListener('change', async event => {
    const [file] = event.target.files;
    if (!file) return;
    try {
      const incoming = parseWorkspace(await file.text(),house);
      for (const key of ['scenarios','issues','views']) {
        const ids = new Set(project[key].map(item=>item.id));
        project[key].push(...incoming[key].filter(item=>!ids.has(item.id)));
      }
      persist(); setOptions(); renderViews(); renderIssues(engine.selected());
    } catch(error) { $('save-status').textContent = error.message; }
    finally { event.target.value = ''; }
  });
  $('save-view').addEventListener('click', () => {
    const view = engine.view();
    if (!view) { $('save-status').textContent = 'Chuyển sang 3D quỹ đạo để lưu góc nhìn.'; return; }
    project.views.push({ ...view,id:crypto.randomUUID(),name:'Góc ' + (project.views.length+1) });
    persist(); renderViews();
  });
  renderViews();
  setOptions();
  renderScenario();
  $('add-issue').addEventListener('click', () => { $('issue-form').hidden = false; $('issue-title').focus(); });
  $('issue-form').addEventListener('submit', event => {
    event.preventDefault();
    const component = engine.selected();
    const title = $('issue-title').value.trim();
    if (!component || !title) return;
    project.issues.push({ id:crypto.randomUUID(),component:component.id,title,created:new Date().toISOString(),status:'open' });
    event.target.reset();
    event.target.hidden = true;
    persist(); renderIssues(component);
  });

  const stats = summary(house);
  $('quantity').textContent = stats.footprint.toLocaleString('vi-VN') + ' m² phủ bì · ' + stats.doors
    + ' cửa đi · ' + stats.windows + ' cửa sổ · ' + stats.parts + ' phần hình học';
  const drawingSheet = $('drawing-sheet');
  const sectionSlider = $('drawing-section-position');
  const drawingScroll = $('drawing-scroll');
  const drawingPaper = $('drawing-paper');
  let zoom = 1;
  function fitPaper() {
    const view = drawingPaper.firstElementChild?.viewBox.baseVal;
    if (!view || !drawingScroll.clientWidth || !drawingScroll.clientHeight) return;
    const css = getComputedStyle(drawingScroll);
    const viewportWidth = drawingScroll.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight);
    const viewportHeight = drawingScroll.clientHeight - parseFloat(css.paddingTop) - parseFloat(css.paddingBottom);
    const paperWidth = Math.max(1,Math.min(viewportWidth, viewportHeight*view.width/view.height));
    drawingPaper.style.width = paperWidth * zoom + 'px';
  }
  function setDrawingZoom(next) {
    zoom = Math.min(4, Math.max(1, next));
    $('drawing-zoom-value').textContent = Math.round(zoom*100) + '%';
    $('drawing-zoom-out').disabled = zoom <= 1;
    $('drawing-zoom-in').disabled = zoom >= 4;
    fitPaper();
    drawingScroll.scrollLeft = (drawingScroll.scrollWidth - drawingScroll.clientWidth)/2;
    drawingScroll.scrollTop = (drawingScroll.scrollHeight - drawingScroll.clientHeight)/2;
  }
  new ResizeObserver(fitPaper).observe(drawingScroll);
  $('drawing-zoom-out').addEventListener('click',()=>setDrawingZoom(zoom/1.4));
  $('drawing-zoom-in').addEventListener('click',()=>setDrawingZoom(zoom*1.4));
  $('drawing-zoom-fit').addEventListener('click',()=>setDrawingZoom(1));
  function refreshDrawing() {
    const sheet = drawingSheet.value;
    const parts = engine.parts();
    $('drawing-section-controls').hidden = sheet === 'plan';
    if (sheet === 'plan') {
      drawingPaper.replaceChildren(drawFloor(house,parts,{sheet:true}));
      setDrawingZoom(1);
      return;
    }
    const { svg, position } = drawBuildingSection(house, parts, sheet, sectionSlider.valueAsNumber);
    $('drawing-section-value').textContent = sheet.toUpperCase() + ' = ' +
      position.toLocaleString('vi-VN',{maximumFractionDigits:2}) + ' m';
    $('drawing-section-map').replaceChildren(drawFloor(house,parts,{section:{axis:sheet,position}}));
    drawingPaper.replaceChildren(svg);
    fitPaper();
  }
  drawingSheet.addEventListener('change',()=>{
    refreshDrawing();
    setDrawingZoom(1);
  });
  sectionSlider.addEventListener('input',refreshDrawing);
  $('export-svg').addEventListener('click', () => {
    const sheet = drawingSheet.value;
    const name = sheet === 'plan' ? 'mat-bang-tang-tret' : 'mat-cat-' + sectionAxes[sheet].code + '-tang-tret';
    const svg = drawingPaper.querySelector('svg');
    if (svg) downloadFile(name+'.svg',new XMLSerializer().serializeToString(svg),'image/svg+xml;charset=utf-8');
  });
  $('export-csv').addEventListener('click', () => {
    const rows = [['Phòng','Diện tích hình học m²','Nguồn số đo'], ...stats.rooms.map(r=>[r.name,r.area.toFixed(2),evidence[r.state]])];
    downloadFile('thong-ke-phong.csv','\uFEFF'+rows.map(row=>row.map(value=>'"'+String(value).replaceAll('"','""')+'"').join(',')).join('\r\n'),'text/csv;charset=utf-8');
  });
  $('print-plan').addEventListener('click', () => window.print());
  return {
    refreshDrawing,
    chooseDrawingSection(axis, percentage) {
      drawingSheet.value = axis;
      sectionSlider.value = percentage;
    },
    refreshIssues: renderIssues,
    placementSettings,
    applyPlacement,
    placementMessage:message=>{ $('scenario-result').textContent = message; },
    enterRenovation: renderScenario,
    restoreBaseline() { dragEnabled = false; engine.scenario(undefined); },
  };
}
