export function createWorkspaceLayout() {
  const container = document.getElementById('workspace-layout');
  const backdrop = document.getElementById('drawer-backdrop');
  const stage = container.querySelector('.stage');
  const compact = matchMedia('(max-width: 1060px)');
  const widePanels = { spaces: true, inspector: true };
  const panels = {
    spaces: { element: document.getElementById('space-panel'), toggle: document.getElementById('toggle-spaces') },
    inspector: { element: document.getElementById('inspector-panel'), toggle: document.getElementById('toggle-inspector') },
  };
  const taskTab = document.getElementById('inspector-tools');
  const displayTab = document.getElementById('inspector-display');
  const tabs = document.getElementById('inspector-tabs');
  const taskControls = document.getElementById('task-controls');
  const displayControls = document.getElementById('display-controls');
  let drawer = null;
  let workspace = 'explore';

  function renderPanels() {
    for (const [name, { element, toggle }] of Object.entries(panels)) {
      const open = compact.matches ? drawer === name : widePanels[name];
      container.dataset[name] = open ? 'open' : 'closed';
      element.hidden = !open;
      toggle.setAttribute('aria-expanded', String(open));
    }
    backdrop.hidden = !compact.matches || !drawer;
    stage.inert = !backdrop.hidden;
  }

  function openDrawer(name, focus = false) {
    drawer = name;
    renderPanels();
    if (focus) panels[name].element.querySelector('.drawer-close').focus();
  }

  function closeDrawer() {
    const openPanel = panels[drawer];
    if (!openPanel) return;
    drawer = null;
    renderPanels();
    openPanel.toggle.focus();
  }

  for (const [name, { element, toggle }] of Object.entries(panels)) {
    toggle.addEventListener('click', () => {
      if (compact.matches) {
        if (drawer === name) closeDrawer();
        else openDrawer(name, true);
      } else {
        widePanels[name] = !widePanels[name];
        renderPanels();
      }
    });
    element.querySelector('.drawer-close').addEventListener('click', closeDrawer);
  }
  backdrop.addEventListener('click', closeDrawer);
  compact.addEventListener('change', () => {
    const focusedPanel = Object.values(panels).find(panel => panel.element.contains(document.activeElement));
    drawer = null;
    renderPanels();
    if (focusedPanel?.element.hidden) focusedPanel.toggle.focus();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && drawer && !document.querySelector('dialog[open]')) closeDrawer();
  });

  function showInspectorPage(page) {
    const showTask = page === 'task';
    taskControls.hidden = !showTask;
    displayControls.hidden = showTask;
    taskTab.setAttribute('aria-pressed', String(showTask));
    displayTab.setAttribute('aria-pressed', String(!showTask));
  }
  taskTab.addEventListener('click', () => showInspectorPage('task'));
  displayTab.addEventListener('click', () => showInspectorPage('display'));

  renderPanels();
  return {
    setWorkspace(next, label) {
      const changed = workspace !== next;
      workspace = next;
      tabs.hidden = next === 'explore' || next === 'drawings' || next === 'upper';
      showInspectorPage(next === 'explore' ? 'display' : 'task');
      document.getElementById('inspector-title').textContent = label;
      if (!changed) return;
      if (compact.matches) {
        if (next === 'explore' || next === 'drawings' || next === 'simulate' || next === 'upper') {
          drawer = null;
          renderPanels();
        } else openDrawer('inspector');
      } else if (next !== 'explore' && !widePanels.inspector) {
        widePanels.inspector = true;
        renderPanels();
      }
    },
    finishSpaceSelection() {
      if (compact.matches && drawer === 'spaces') closeDrawer();
    },
  };
}
