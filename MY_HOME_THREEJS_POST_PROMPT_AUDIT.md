# PHONG HOUSE — Post-Master-Prompt Audit & Product Polish Roadmap

Assessment: 19/12/2026 (ICT). Repo: https://github.com/NT-Phong/My-Home-ThreeJS
Baseline e70a10c7c67f802239003a00b2f10993493e3388.
Latest inspected main 0d207e612c4b3e186c01de7097a89865ac5ac11c (13:12:12 ICT).
Intermediate cd935a269d2a96a3ba81780c6138de9071552759.
Compare https://github.com/NT-Phong/My-Home-ThreeJS/compare/e70a10c7c67f802239003a00b2f10993493e3388...0d207e612c4b3e186c01de7097a89865ac5ac11c

## Verdict
A functional engineering foundation with semantic JSON, local workspace, drawing and walkthrough engine; NOT a polished complete digital twin. Latest UI commit creates a major integration regression (P0). Prioritize visible reachable features, correct layout, cohesive interaction, visual fidelity; do not blindly add more features or rewrite stack. No repository edits were performed.

## Reproducible audit
- Git trees and immutable file reads; two commits ahead, 25 changed files, 23,161 added/94 removed lines (17,468 JSON + 3,738 vendor GLTFExporter lines; not equivalent to feature completeness).
- Repo tracked blobs: 64 to 84, 24,652,388 to 25,195,807 B. HTML/CSS/JS/domain/engine source: 37,752 to 97,211 B (includes d.ts in new total). house.json 353,943 B. Six original JPG files and both original GLBs unchanged by blob SHA. Created static copy of source, vendor and JSON at latest SHA; large JPGs not materialized.
- Independently ran npm test (6/6 pass), npm run build (passes on source/data/vendor copy; cannot establish original photo loading), node --check viewer.js and workspace.js. Python jsonschema validates both house and sample against house.schema.json.
- New generator using house.json creates GLB 151,704 B, 804 mesh part instances, 817 nodes, 13,084 primitive triangles. Comparing original GLB to regenerated: matching transforms (rounded 7 decimal places), scales, mesh/material names for all 804 parts, same material definitions. New SHA-256 551a3752121b1a4ae82ca10386ec6f6bef526f6a59cb65a19e17bb4001afa75d; not byte-identical (source/number representation and related metadata); archived original GLB SHA unchanged. Runtime uses JSON, not GLB; distinguish generated file stats from actual GPU per-frame.
- Attempted latest tests/browser.cjs; blocked at chromium launch because Chrome binary is unavailable. No live screenshots, FPS, mobile rendering, or real end-to-end tests independently verified. No GitHub Pages/public preview indicated. docs/status.md claims previous Chrome SwiftShader metrics 81 draw calls, 9,802 rendered triangles, initial frame 2.7–4 sec; these are historical/developer-reported and not verified for latest UI. Not real device FPS.
- Static HTML parsed with lxml: all four tool panels have hidden ancestor task-controls; no references to this id in any application JS. CSS [hidden] {display:none!important}. The latest commit modified only index.html, no CSS/JS; old CSS two columns now has three visible children. Confirm via links below. User observed roughness; no screenshot-based assertion.

## Critical issues
| Priority | Finding | Evidence | Fix and acceptance |
|---|---|---|---|
| P0 | Tools unreachable | index.html L95–140: inspector-tabs and task-controls hidden; viewer.js setWorkspace L932–951 only toggles child workspace-panel hidden. No JS refs task-controls/inspector-tabs. CSS L147 hidden important. | Central UI state derived from active workspace; child tool visible for Inspect/Drawings/Simulate/Renovate. Playwright verify actual visibility and click each control; not merely child attribute. |
| P0 | 3-column layout not implemented | index.html L49–90 adds space-panel before stage and inspector. CSS L92 grid-template-columns minmax(0,1fr) 295px; desktop stage becomes second narrow column, inspector auto-places further row; no visible styles for new space-panel/drawer. | Desktop grid 220–260 / minmax(0,1fr) / 300–330 (resizable, collapse); tablet/mobile canvas first, overlays/drawers. Screenshots at 1440x900, 1024x768, 768x1024, 390x844; no overflow and model uses available space. |
| P0 | New control affordances unimplemented | toggle-spaces, toggle-inspector, drawer-close, drawer-backdrop, space-search, space-count, space-map, inspector-tools/display and inspector title/context no matching handlers/updates. | Wire state/ARIA, Escape, focus restore, click backdrop, filter rooms, interactive map, selection synchronization. Remove any feature not implemented instead of fake control. |
| P1 | UI test regression | Latest HTML-only commit modified neither test nor JS/CSS. tests/browser.cjs L41+ relies on visible object-search, etc. Old documented pass not evidence for latest. | Execute full suite HEAD on actual Chrome, add drawer/toolbar tests, screenshots, viewport geometry assertion; CI gate every push. |
| P1 | Runtime data is part-level not parametric building entities | 804 parts all estimated; 227 slab, 225 ceiling, 155 wall parts including decorative details; no host relationships, only 3 assemblies and 1 movable. | Separate semantic wall/door/furniture/room entities from render parts; stable IDs/metadata and host openings; preserve raw evidence. |
| P1 | Renovation not a generalized editor | src/workspace.js L40–85 hardcodes living-cabinet; validateOffset checks room bounds, not collision with other objects. | Select/drag/rotate/snap any authorized movable assembly, preview invalid placement, undo/redo per scenario, duplicate/delete, compare overlays. Keep true geometry and structural alterations separate, labeled proposed. |
| P1 | Missing latest browser coverage | no real Chrome in audit environment; tests domain focus on sampled behavior, not complex paths. | Real Chrome/mobile/keyboard/touch/GPU test; shader/software numbers separate from real hardware. |
| P2 | Import validation gaps | tested duplicate issue IDs accepted, invalid room source accepted by validateHouse. parseWorkspace validates component and fields, not unique issue/view IDs; schema validates shape, runtime cross-ref completeness inconsistent. | Full runtime/schema cross-validation, referential integrity, unique IDs, backup handling and version migrations. Reject invalid payloads with helpful messages. |
| P2 | State/context inconsistencies | spawn resets yaw; no continuous roomAt update during movement in animateWalk; mode/setView reset visibility, walk position; no guided transition; heading/context static. | State machine for camera/workspace/selection/floor; room detection on walk; save state, animation transition, consistent mode hints; use meaningful labels and controls. |
| P2 | Graphical fidelity largely same as baseline | viewer.js L116–209 canvas procedural texture; L302–352 similar ACES, RoomEnvironment, directional/hemisphere/point light. src/engine/model.js box/ellipsoid/cylinder only, avatar L387–398 capsules/sphere. | Art direction and material refinement; low-cost ambient/contact shadows, subtle bevels, original realistic texture data, wall/floor detail, smooth character animation, context. Do not invent undocumented house elements as actual. |
| P2 | Public repository privacy | Tree contains 6 unchanged high-resolution private home photos & floorplan; repo public per prior audit; README says local service. | If private details not intended for public, review visibility and remove sensitive assets/history deliberately. Never push or change access without owner request. |

## 25-category baseline comparison (C=source implementation present, P=partial, M=missing; UI broken where marked)
| ID | Requirement | Before | New engine | Current usability / limitation |
|---|---|---|---|---|
| A01 | Ground-floor geometry | C | C | original geometry retained, current data estimated |
| A02 | Whole home, floors, roof/exterior | P | P | still 1 floor, unknowns explicit |
| A03 | Single source, stable IDs/provenance | P | P | JSON schema, 804 IDs, cross-refs need tightening; render part vs entity |
| A04 | Orbit/pan/zoom/reset | C | C | stage sizing regression |
| A05 | Room views/detail | C | C | room list remains wired, new search missing |
| A06 | Orthographic plan | C | C | top-down clip |
| A07 | First-person/free fly | M | P | first-person, WASD/touch, no free fly; starts entering simulate but tool panel hidden |
| A08 | Avatar/third-person/animation | M | P | capsule/sphere, leg oscillation; control hidden |
| A09 | Collision/stair/door/floor | M | P | XZ bounds and door collision; stairs are obstacles, no vertical traversal |
| A10 | Minimap/path/measurement | M | P | map marker, two-point measurement and snap; no path or persistent dimensions; tools hidden; left map empty |
| A11 | Layers/dollhouse/explode/Xray/section | P | P | wire/xray, clipping X/Y/Z; layer granularity narrow and no exploded view |
| A12 | Selection/inspector | P | P | raycast ranges map to IDs, bounds and source; tools hidden; part-level |
| A13 | Doors/furniture/lighting | P | P | only bedroom door, one movable cabinet, no physical light switches |
| A14 | PBR/environment/day night | P | P | day/night illustrative lighting, no location/orientation/astronomical model |
| A15 | Drawings/schedules | P | P | SVG plan, dimensions total only, CSV areas, print; no elevation/section/roof/electrical drawings; export buttons hidden |
| A16 | Structural/MEP | M | P | exposed fixtures only; no structural model or verified routes |
| A17 | Renovation | M | P | numeric XZ offsets for cabinet, in-session undo/redo, toggle before/after; tools hidden |
| A18 | Annotation/inspection | P | P | note per component (title/status), no issue management; tools hidden |
| A19 | Persistence/import/export | P | P | localStorage, JSON backup merge, GLB/PNG, view; no entire new house import UI; draw export controls hidden |
| A20 | UI/UX/responsive/accessibility | P | P (regression) | new 5 workspaces, latest partial refactor broken |
| A21 | Performance | P | P improved | requestAnimationFrame on demand, batching ranges, quality presets, counters; GPU measurement missing |
| A22 | Toolchain/tests/docs | P | P improved | 6 tests pass, build passes, actual latest browser unverified and CSS regression; no CI |
| A23 | Human activity simulations | M | M | one avatar walking only, no human scenarios |
| A24 | IFC/BIM export/import | M | M | GLB + JSON only; semantic source not IFC |
| A25 | Skills | C | C | 13 distinct skills, 39 files duplicates unchanged |

## Design system and product experience direction
Premium architectural digital twin, not website landing page nor generic admin dashboard. Inspired by principles (not clone) of SANTAL, Norm, Matterport, Speckle. UI is application shell, not marketing layout.
- Light: #F5F3EE background, #FBFAF7 surface, #DCD9D0 border, #344C3D primary, #222723 text, #A56C42 attention; define tokens no arbitrary hex everywhere. Optional dark immersive #141716 / #202522 / #B8A17C / #F2EFE7; blueprint technical palette only in drawing mode. Contrast tests, accessible label icons, semantic states; command bar, one accent, typography with Vietnamese support; 12–14px field labels, 14–16px body; 36–44px touch interactions.
- Top compact bar project/floor/current state | Explore/Inspect/Drawings/Simulate/Renovate | save/export; no huge h1 reducing canvas. On desktop left space/layer tree and minimap, center 3D canvas, right contextual inspector; bottom viewport tool dock/navigation controls, unobtrusive orientation, scale and status. Mobile canvas first + bottom sheets/drawer, correct touch controls. Do not duplicate room lists/menus.
- Context-sensitive tools based on active mode. Outline hover/select, focus object, query property groups, show data provenance, evidence photo panel. Explicit progress/error/empty/saved states; keyboard shortcut/help; save-and-restore context. 150–300ms short transitions on camera/UI, reduced motion respects preference.
- Rendering: improve architecturally readable edge bevel/normal, physically plausible tiled material roughness/normal maps, lighting/ambient contact, floor contact shadows, exposure balance. High quality optional AO/soft shadows/HDRI with licensed assets and adaptive effects; low quality no costly passes; improve room framing, near clipping, tween paths only when safe. Accurate existing house vs hypothetical staging separate. No gratuitous effects.

## Roadmap ordered by real user value
### Sprint 0 (repair and baseline)
Fix UI layout, drawer/search, tool visibility and interaction wiring; Playwright every workspace/route; screenshots before/after, compare DOM. No incomplete control displayed; actual browser render, valid mobile layout and console errors. Preserve original evidence and independently verify data.
### Sprint 1 (premium viewer and experience)
- One clear stage/workspace UI, semantic room/layer/model tree, search, select and focus, camera cube, orthographic six directions, viewport fullscreen, fit selection, bookmarks, guided tour, clickable map with heading and current room.
- Scene quality: material variants, realistic textured wall/floor/wood low-cost, optional AO/lighting presets, environment/ground context as explicitly illustrative, camera spring smoothing; scene remains responsive. Gallery of actual reference photos tied to room and viewpoint, compare original/model; no invented upper floor/exterior.
- Human: realistic licensed or original low-poly rigged human, AnimationMixer idle/walk/run blending, capsule or navmesh robust collision, stairs/ramp and landing only when geometry/levels confirmed, 1st/3rd camera damping and raycast camera obstruction; keyboard, mobile joystick, pointer-lock/escape feedback, speed controls and reset safe spawn. Add free-fly as separate inspection mode, not physics walk.
### Sprint 2 (technical workspace)
- Semantic model tree with walls/doors/windows/slabs/fixtures and real metadata; measured/documented/estimated/proposed/unknown with source link and confidence. Data editing with validation and version diff; connect selections across 2D/3D. Multi-floor only from measurements or separately proposed levels.
- Drawing sheet manager: scaled plans for each storey, wall thickness, openings, dimensions, room area, furniture plan, elevation and section from actual geometry, dimension chains, hatch/legend/titleblock/scale, SVG/DXF/PDF export actual. Optional north/site/roof/MEP sheets only if measured source supplied; not fabricate.
- Measurement toolkit with points, edge/vertex snaps, orthogonal, clearance, area, perimeter, height, editable labels, persisted measurements. Issue annotations/photos and status workflow on model IDs.
- Section plane X/Y/Z proper caps and draggable gizmo; clipping box, isolate, exploded view by semantic assemblies/dependencies; layer filters and selection. MEP fixture colors as separate layer; no pretend wiring/pipe networks.
### Sprint 3 (renovation)
- General transform gizmo, move/rotate allowed furniture, collision/clearance warnings, snap grids, numeric precision, space checks; constraints on walls. Undo/redo, history, named variants, duplicate/delete, snapshot restore; localStorage/IndexedDB export validated. Baseline locked and scenario isolated; support overlay/morph only for same camera and geometry compatible, compare side-by-side and changed entity list. Floor-2 proposal only separate and review by qualified structural professional.
- Furniture/material library licensed or own; distinguish placed virtual objects vs documented actual. Scenario for circulation, door clearance, furniture arrangements, cost lists from user data (not estimates of engineering safety).
### Sprint 4 (advanced and performance)
- Path planning and supervised illustrative activities (walk/sit/living flow); ensure not physical proof. Lighting/time slider with verified orientation if available, otherwise illustrative. Optional section snapshots, video walkthrough, scene sharing via file, versioned backup; IFC/DXF interoperable only with meaningful semantic mappings and validation.
- Render performance: compare same camera/model/device/DPR, use renderer.info/Performance API; LOD/cache compressed textures and lazy thumbnails/full photos, batch static/fine picking, instancing repeated elements where worthwhile. Reusable geometry/materials, dispose on destroy/rebuild, context loss and error states, actual desktop/mobile GPU. Target 60 FPS desktop, 30 FPS weak mobile under defined tests, not claimed benchmark. Track cold/warm startup, P95 frame time, idle CPU, draw calls, triangles, memory and network transfer. Retain no idle rendering.

## Codex execution directive (copy-ready)
Do NOT start another breadth-first feature implementation. Treat HEAD 0d207e61 as a broken UI integration checkpoint. First prove regression and repair task-controls, inspector-tabs, drawer toggles, search, count and maps; correct desktop 3-column CSS and responsive drawer flow; ensure active workspace opens correct content. Add E2E tests asserting element visibility, actual controls and visual layout on desktop/mobile. Run full suite at exact final SHA, not old checkpoint. Preserve model 804 parts and original source photos; no invented structural data, no deleting working features and no unrelated framework rewrite. Then implement a coherent architecture-studio design system and premium Explore experience, followed by character/camera polish, semantic technical workspace and renovation editor, one tested vertical slice at a time. Each phase must ship a functional experience with screenshots, changed files, test log, actual performance numbers and remaining limitations. All drawing/simulation data derived from source JSON and provenance. Add no inactive button and no misleading claims. Use own/authorized assets only.

## Links to findings (immutable)
- https://github.com/NT-Phong/My-Home-ThreeJS/compare/cd935a269d2a96a3ba81780c6138de9071552759...0d207e612c4b3e186c01de7097a89865ac5ac11c
- https://github.com/NT-Phong/My-Home-ThreeJS/blob/0d207e612c4b3e186c01de7097a89865ac5ac11c/index.html#L49-L140
- https://github.com/NT-Phong/My-Home-ThreeJS/blob/0d207e612c4b3e186c01de7097a89865ac5ac11c/src/viewer.css#L82-L110
- https://github.com/NT-Phong/My-Home-ThreeJS/blob/0d207e612c4b3e186c01de7097a89865ac5ac11c/src/viewer.css#L147-L168
- https://github.com/NT-Phong/My-Home-ThreeJS/blob/0d207e612c4b3e186c01de7097a89865ac5ac11c/src/viewer.js#L932-L951
- https://github.com/NT-Phong/My-Home-ThreeJS/blob/0d207e612c4b3e186c01de7097a89865ac5ac11c/src/viewer.js#L387-L399
- https://github.com/NT-Phong/My-Home-ThreeJS/blob/0d207e612c4b3e186c01de7097a89865ac5ac11c/src/viewer.js#L811-L845
- https://github.com/NT-Phong/My-Home-ThreeJS/blob/0d207e612c4b3e186c01de7097a89865ac5ac11c/src/workspace.js
- https://github.com/NT-Phong/My-Home-ThreeJS/blob/0d207e612c4b3e186c01de7097a89865ac5ac11c/src/domain/house.js
- https://github.com/NT-Phong/My-Home-ThreeJS/blob/0d207e612c4b3e186c01de7097a89865ac5ac11c/docs/status.md
- https://github.com/NT-Phong/My-Home-ThreeJS/blob/0d207e612c4b3e186c01de7097a89865ac5ac11c/tests/browser.cjs

No actual structural safety or engineering conclusion. Any load-bearing, foundation, reinforcement/hidden MEP, new floor or wall removal needs survey and qualified professional assessment. Do not use models or simulations to certify this.
