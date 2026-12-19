import { createWorkspace, parseWorkspace, summary, validateOffset, evidence } from './domain/house.js';
import { drawFloor, downloadFile } from './engine/drawings.js';

export function wireWorkspace(house, engine) {
  const $ = id => document.getElementById(id);
  const storageKey = 'phong-house/workspace/v1/' + house.id;
  const history = [];
  const future = [];
  let project = createWorkspace(house.id);
  let scenarioId = '';
  let baseline = false;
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
  const setOptions = () => {
    const list = $('scenario-list');
    list.replaceChildren(new Option('Hiện trạng', ''), ...project.scenarios.map(s => new Option(s.name,s.id)));
    list.value = scenarioId;
  };
  const renderScenario = () => {
    const active = activeScenario();
    $('scenario-form').hidden = !active;
    const offset = active?.offsets['living-cabinet'] ?? [0,0,0];
    $('offset-x').value = offset[0];
    $('offset-z').value = offset[2];
    $('compare-scenario').setAttribute('aria-pressed',String(baseline));
    $('compare-scenario').textContent = baseline ? 'Xem phương án' : 'Xem hiện trạng';
    $('undo-scenario').disabled = history.length === 0;
    $('redo-scenario').disabled = future.length === 0;
    $('scenario-result').textContent = active
      ? (baseline ? 'Đang xem hiện trạng.' : 'Đang xem phương án. Dịch tủ X ' + offset[0] + ' m, Z ' + offset[2] + ' m.')
      : 'Tạo phương án để thử vị trí tủ mà giữ riêng mô hình hiện trạng.';
    engine.scenario(baseline ? undefined : active);
  };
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
    $('issue-list').replaceChildren(...project.issues.filter(i => i.component === component?.id).map(issue => {
      const row = document.createElement('p');
      row.className = 'panel-note';
      row.textContent = 'Cần khảo sát · ' + issue.title;
      return row;
    }));
  };
  $('new-scenario').hidden = !house.assemblies.some(a=>a.movable);
  $('new-scenario').addEventListener('submit', event => {
    event.preventDefault();
    const name = $('scenario-name').value.trim();
    if (!name) return;
    project.scenarios.push({ id: crypto.randomUUID(), name, offsets: {} });
    scenarioId = project.scenarios.at(-1).id;
    history.length = future.length = 0;
    baseline = false;
    $('scenario-name').value = '';
    persist(); setOptions(); renderScenario();
  });
  $('scenario-list').addEventListener('change', event => {
    scenarioId = event.target.value;
    history.length = future.length = 0;
    baseline = false;
    renderScenario();
  });
  $('scenario-form').addEventListener('submit', event => {
    event.preventDefault();
    try {
      const next = validateOffset(house,'living-cabinet',[$('offset-x').valueAsNumber,0,$('offset-z').valueAsNumber]);
      history.push(activeScenario().offsets['living-cabinet'] ?? [0,0,0]);
      future.length = 0;
      activeScenario().offsets['living-cabinet'] = next;
      baseline = false;
      persist(); renderScenario();
    } catch (error) { $('scenario-result').textContent = error.message; }
  });
  for (const [button,from,to] of [['undo-scenario',history,future],['redo-scenario',future,history]]) {
    $(button).addEventListener('click', () => {
      const scenario = activeScenario();
      if (!scenario || !from.length) return;
      to.push(scenario.offsets['living-cabinet'] ?? [0,0,0]);
      scenario.offsets['living-cabinet'] = from.pop();
      persist(); renderScenario();
    });
  }
  $('compare-scenario').addEventListener('click', () => { baseline = !baseline; renderScenario(); });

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
  function partsForDrawing() { return engine.parts(); }
  const serial = svg => new XMLSerializer().serializeToString(svg);
  $('export-svg').addEventListener('click', () => downloadFile('mat-bang-tang-tret.svg',serial(drawFloor(house,partsForDrawing(),{sheet:true})),'image/svg+xml;charset=utf-8'));
  $('export-csv').addEventListener('click', () => {
    const rows = [['Phòng','Diện tích hình học m²','Nguồn số đo'], ...stats.rooms.map(r=>[r.name,r.area.toFixed(2),evidence[r.state]])];
    downloadFile('thong-ke-phong.csv','\uFEFF'+rows.map(row=>row.map(value=>'"'+String(value).replaceAll('"','""')+'"').join(',')).join('\r\n'),'text/csv;charset=utf-8');
  });
  $('print-plan').addEventListener('click', () => window.print());
  return {
    refreshDrawing: () => $('drawing-stage').replaceChildren(drawFloor(house,partsForDrawing(),{sheet:true})),
    refreshIssues: renderIssues,
    enterRenovation: renderScenario,
    restoreBaseline: () => engine.scenario(undefined),
  };
}
