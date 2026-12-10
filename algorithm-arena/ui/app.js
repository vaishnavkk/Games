import {
  canWalkEdge,
  wouldCreateCycle,
  computeFlowState,
  validateSolution,
  validatePuzzleSchema,
  solvePuzzle,
  getHint,
  getWorlds,
  getDailyChallenge,
  generatePuzzle,
} from '../engine/index.js';
import { createSvgBoard } from './svgBoard.js';
import { createReplayController } from './replay.js';

const STORAGE_KEY = 'algo-arena:progress';
const MAX_PUZZLE_PARAM_LENGTH = 32768;

const TYPE_META = {
  'shortest-path': {
    label: 'Dijkstra',
    objective: 'Click connected nodes from Start to Target to build the minimum-cost path. Click the last or previous node to step back.',
    metricLabel: 'Path Cost',
  },
  mst: {
    label: 'Kruskal MST',
    objective: 'Click edges to connect all nodes with minimum total weight. Cycles are rejected.',
    metricLabel: 'Tree Weight',
  },
  'topo-sort': {
    label: "Kahn's Topo-Sort",
    objective: 'Reorder tasks (drag, tap two cards, or use Up/Down) so every prerequisite comes before its dependents.',
    metricLabel: 'Tasks',
  },
  'max-flow': {
    label: 'Edmonds-Karp Flow',
    objective: 'Adjust edge flows from Source to Sink to maximize net flow while obeying capacity and node conservation.',
    metricLabel: 'Net Flow',
  },
};

function loadProgress() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { levels: {}, daily: {} };
    const parsed = JSON.parse(raw);
    return {
      levels: parsed?.levels && typeof parsed.levels === 'object' ? parsed.levels : {},
      daily: parsed?.daily && typeof parsed.daily === 'object' ? parsed.daily : {},
    };
  } catch {
    return { levels: {}, daily: {} };
  }
}

function saveProgress(progress) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

function formatStars(count) {
  const n = Math.max(0, Math.min(3, Number(count) || 0));
  return '★'.repeat(n) + '☆'.repeat(3 - n);
}

function parseSeedParam(raw) {
  if (raw === null || raw === undefined || raw === '') return 101;
  const num = Number(raw);
  return Number.isFinite(num) && String(num) === String(raw).trim() ? num : String(raw).trim();
}

function parsePuzzleParam(raw) {
  if (typeof raw !== 'string' || !raw.trim()) {
    return { ok: false, error: 'Puzzle URL parameter is empty.' };
  }
  if (raw.length > MAX_PUZZLE_PARAM_LENGTH) {
    return {
      ok: false,
      error: `Puzzle URL parameter exceeds ${MAX_PUZZLE_PARAM_LENGTH} character limit.`,
    };
  }
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, error: 'Invalid puzzle JSON in ?puzzle= parameter.' };
  }
  const validated = validatePuzzleSchema(parsed);
  if (!validated || !validated.ok) {
    return {
      ok: false,
      error: validated?.error || 'Invalid puzzle schema in ?puzzle= parameter.',
    };
  }
  return { ok: true, graph: validated.graph };
}

function stripBadQueryParams(keys) {
  try {
    const url = new URL(window.location.href);
    let changed = false;
    for (const key of keys) {
      if (url.searchParams.has(key)) {
        url.searchParams.delete(key);
        changed = true;
      }
    }
    if (changed && window.history && typeof window.history.replaceState === 'function') {
      const search = url.searchParams.toString();
      const nextUrl = `${url.pathname}${search ? `?${search}` : ''}${url.hash}`;
      window.history.replaceState(null, '', nextUrl);
    }
  } catch {
    // Ignore history API errors in restricted contexts
  }
}

function initApp() {
  const worlds = getWorlds();
  let progress = loadProgress();

  const els = {
    worldTabs: document.getElementById('world-tabs'),
    levelList: document.getElementById('level-list'),
    totalStarsValue: document.getElementById('total-stars-value'),
    dailyBtn: document.getElementById('daily-challenge-btn'),
    customSeedForm: document.getElementById('custom-seed-form'),
    customType: document.getElementById('custom-type'),
    customSeed: document.getElementById('custom-seed'),
    customDifficulty: document.getElementById('custom-difficulty'),
    puzzleAlgoBadge: document.getElementById('puzzle-algo-badge'),
    puzzleDiffBadge: document.getElementById('puzzle-diff-badge'),
    puzzleSeedBadge: document.getElementById('puzzle-seed-badge'),
    puzzleTitle: document.getElementById('puzzle-title'),
    puzzleObjective: document.getElementById('puzzle-objective'),
    liveMetricLabel: document.getElementById('live-metric-label'),
    liveMetricValue: document.getElementById('live-metric-value'),
    levelStarsDisplay: document.getElementById('level-stars-display'),
    svg: document.getElementById('graph-svg'),
    feedbackBanner: document.getElementById('feedback-banner'),
    feedbackStars: document.getElementById('feedback-stars'),
    feedbackText: document.getElementById('feedback-text'),
    hintBtn: document.getElementById('hint-btn'),
    hintsLeft: document.getElementById('hints-left'),
    resetBtn: document.getElementById('reset-btn'),
    submitBtn: document.getElementById('submit-btn'),
    beatMachineBtn: document.getElementById('beat-machine-btn'),
    modePanelTitle: document.getElementById('mode-panel-title'),
    modePanelMeta: document.getElementById('mode-panel-meta'),
    modePanelBody: document.getElementById('mode-panel-body'),
    replayPanel: document.getElementById('replay-panel'),
    replayPlayBtn: document.getElementById('replay-play-btn'),
    replayPrevBtn: document.getElementById('replay-prev-btn'),
    replayNextBtn: document.getElementById('replay-next-btn'),
    replayResetBtn: document.getElementById('replay-reset-btn'),
    replaySpeedSelect: document.getElementById('replay-speed-select'),
    replayCaption: document.getElementById('replay-caption'),
    replayCounter: document.getElementById('replay-counter'),
    replayQueue: document.getElementById('replay-queue'),
  };

  const state = {
    activeWorldIdx: 0,
    activeLevelIdx: 0,
    mode: 'campaign', // 'campaign' | 'daily' | 'custom'
    levelId: null,
    dailyDate: null,
    title: '',
    algorithm: '',
    graph: null,
    solved: null,
    hintsLeft: 3,
    activeHint: null,
    // Player inputs per type
    path: [],
    selectedEdgeIds: [],
    order: [],
    selectedNodeId: null,
    flows: {},
    flowState: null,
    replayActive: false,
    replayController: null,
    dragNodeId: null,
  };

  const svgBoard = createSvgBoard(els.svg, {
    onNodeClick: (nodeId) => handleNodeClick(nodeId),
    onEdgeClick: (edgeId, ev) => handleEdgeClick(edgeId, ev),
  });

  function getNodeLabel(id) {
    const n = state.graph?.nodes?.find((item) => item.id === id);
    return n?.label ?? id;
  }

  function setFeedback(kind, message, stars = 0) {
    els.feedbackBanner.classList.remove('is-valid', 'is-invalid', 'is-hint', 'is-warn');
    if (kind) els.feedbackBanner.classList.add(kind);
    els.feedbackStars.textContent = stars > 0 ? formatStars(stars) : '';
    els.feedbackText.textContent = message;
  }

  function stopReplayIfActive() {
    if (state.replayActive && state.replayController) {
      state.replayController.pause();
      state.replayController.reset();
      state.replayActive = false;
      svgBoard.clearReplayState();
      els.replayPanel.classList.remove('is-playing');
    }
  }

  function getPlayerInput() {
    switch (state.graph.type) {
      case 'shortest-path':
        return { path: state.path.slice() };
      case 'mst':
        return { selectedEdgeIds: state.selectedEdgeIds.slice() };
      case 'topo-sort':
        return { order: state.order.slice() };
      case 'max-flow':
        return { flows: { ...state.flows } };
      default:
        return null;
    }
  }

  function resetPuzzleInput() {
    stopReplayIfActive();
    state.activeHint = null;
    state.selectedNodeId = null;
    const g = state.graph;

    if (g.type === 'shortest-path') {
      state.path = g.start ? [g.start] : [];
    } else if (g.type === 'mst') {
      state.selectedEdgeIds = [];
    } else if (g.type === 'topo-sort') {
      state.order = g.nodes.map((n) => n.id);
    } else if (g.type === 'max-flow') {
      state.flows = Object.fromEntries(g.edges.map((e) => [e.id, 0]));
      state.flowState = computeFlowState(g, state.flows);
    }

    setFeedback('', 'Select your moves on the board or panel, then click Submit.');
    renderAll();
  }

  function bindReplayController() {
    if (state.replayController) {
      state.replayController.destroy();
      state.replayController = null;
    }
    state.replayActive = false;
    state.solved = solvePuzzle(state.graph);
    state.replayController = createReplayController({
      graph: state.graph,
      solutionData: state.solved,
      svgBoard,
      elements: {
        playBtn: els.replayPlayBtn,
        prevBtn: els.replayPrevBtn,
        nextBtn: els.replayNextBtn,
        resetBtn: els.replayResetBtn,
        speedSelect: els.replaySpeedSelect,
        captionEl: els.replayCaption,
        stepCounterEl: els.replayCounter,
        queueEl: els.replayQueue,
      },
      onStepChange: ({ index, total, step }) => {
        if (index >= 0 && step) {
          state.replayActive = true;
          els.replayPanel.classList.add('is-playing');
        } else if (index < 0 || total === 0) {
          state.replayActive = false;
          els.replayPanel.classList.remove('is-playing');
          svgBoard.clearReplayState();
        }
      },
    });
  }

  function loadGraphSession({
    mode,
    graph,
    title,
    algorithm,
    levelId = null,
    dailyDate = null,
    diffLabel = '',
    initialFeedback = null,
  }) {
    if (state.replayController) {
      state.replayController.destroy();
      state.replayController = null;
    }
    state.mode = mode;
    state.graph = graph;
    state.title = title;
    state.algorithm = algorithm;
    state.levelId = levelId;
    state.dailyDate = dailyDate;
    state.hintsLeft = 3;
    state.activeHint = null;
    state.replayActive = false;

    const meta = TYPE_META[graph.type];
    els.puzzleAlgoBadge.textContent = algorithm || meta.label;
    els.puzzleDiffBadge.textContent =
      diffLabel || (graph.difficulty != null ? `Difficulty ${graph.difficulty}` : 'Custom Puzzle');
    els.puzzleSeedBadge.textContent = graph.seed != null ? `Seed ${graph.seed}` : 'Custom JSON';
    els.puzzleTitle.textContent = title;
    els.puzzleObjective.textContent = meta.objective;
    els.liveMetricLabel.textContent = meta.metricLabel;

    resetPuzzleInput();
    bindReplayController();
    if (initialFeedback) {
      setFeedback(initialFeedback.kind, initialFeedback.message, initialFeedback.stars ?? 0);
    } else if (state.solved && state.solved.valid === false && state.solved.reason) {
      setFeedback('is-warn', state.solved.reason);
    }
    renderCampaignBar();
  }

  function loadCampaignLevel(worldIdx, levelIdx, options = {}) {
    state.activeWorldIdx = worldIdx;
    state.activeLevelIdx = levelIdx;
    const world = worlds[worldIdx];
    const level = world.levels[levelIdx];
    const graph = generatePuzzle(level.type, level.seed, level.difficulty);
    loadGraphSession({
      mode: 'campaign',
      graph,
      title: `${world.worldNumber}.${level.levelNumber} ${level.title}`,
      algorithm: world.algorithm,
      levelId: level.id,
      diffLabel: `Level ${level.levelNumber} (Diff ${level.difficulty})`,
      initialFeedback: options.initialFeedback ?? null,
    });
  }

  function loadDailyChallenge(dateStr) {
    const daily = getDailyChallenge(dateStr);
    loadGraphSession({
      mode: 'daily',
      graph: daily.graph,
      title: daily.title,
      algorithm: daily.algorithm,
      dailyDate: daily.date,
      diffLabel: `Daily (Local Date: ${daily.date}) • Diff ${daily.difficulty}`,
    });
  }

  function loadCustomPuzzle(type, seed, difficulty) {
    const parsedSeed = parseSeedParam(seed);
    const diff = Math.max(1, Math.min(5, Number(difficulty) || 1));
    const graph = generatePuzzle(type, parsedSeed, diff);
    const meta = TYPE_META[type];
    loadGraphSession({
      mode: 'custom',
      graph,
      title: `Custom ${meta.label}`,
      algorithm: meta.label,
      diffLabel: `Diff ${diff}`,
    });
  }

  function loadExplicitPuzzle(graph) {
    const meta = TYPE_META[graph.type];
    els.customType.value = graph.type;
    if (graph.seed !== undefined && graph.seed !== null) {
      els.customSeed.value = String(graph.seed);
    }
    if (graph.difficulty !== undefined && graph.difficulty !== null) {
      const clampedDiff = Math.max(1, Math.min(5, Number(graph.difficulty) || 2));
      els.customDifficulty.value = String(clampedDiff);
    }
    loadGraphSession({
      mode: 'custom',
      graph,
      title: typeof graph.title === 'string' && graph.title.trim() ? graph.title.trim() : `Custom ${meta.label}`,
      algorithm:
        typeof graph.algorithm === 'string' && graph.algorithm.trim() ? graph.algorithm.trim() : meta.label,
      diffLabel:
        graph.difficulty !== undefined && graph.difficulty !== null
          ? `Custom • Diff ${graph.difficulty}`
          : 'Custom Puzzle',
    });
  }

  function handleNodeClick(nodeId) {
    stopReplayIfActive();
    state.activeHint = null;
    const g = state.graph;

    if (g.type === 'shortest-path') {
      const len = state.path.length;
      if (len === 1 && nodeId === g.start) {
        renderAll();
        return;
      }
      if (len >= 2 && (nodeId === state.path[len - 1] || nodeId === state.path[len - 2])) {
        state.path.pop();
        setFeedback('', `Stepped back to ${getNodeLabel(state.path[state.path.length - 1])}.`);
        renderAll();
        return;
      }
      if (canWalkEdge(g, state.path, nodeId)) {
        state.path.push(nodeId);
        if (nodeId === g.target) {
          setFeedback('', `Reached target ${getNodeLabel(nodeId)}! Click Submit to check optimality.`);
        } else {
          setFeedback('', `Walked to ${getNodeLabel(nodeId)}.`);
        }
        renderAll();
      } else {
        const tail = state.path[len - 1];
        const msg =
          tail === g.target
            ? 'Target already reached. Step back or Submit your path.'
            : `Cannot walk directly from ${getNodeLabel(tail)} to ${getNodeLabel(nodeId)}.`;
        setFeedback('is-warn', msg);
      }
      return;
    }

    if (g.type === 'topo-sort') {
      if (!state.selectedNodeId) {
        state.selectedNodeId = nodeId;
      } else if (state.selectedNodeId === nodeId) {
        state.selectedNodeId = null;
      } else {
        moveTopoNodeToTarget(state.selectedNodeId, nodeId);
        state.selectedNodeId = null;
      }
      renderAll();
    }
  }

  function handleEdgeClick(edgeId, ev) {
    stopReplayIfActive();
    state.activeHint = null;
    const g = state.graph;
    const edge = g.edges.find((e) => e.id === edgeId);
    if (!edge) return;

    if (g.type === 'shortest-path') {
      const len = state.path.length;
      const tail = state.path[len - 1];
      const prev = len >= 2 ? state.path[len - 2] : null;
      if (prev && ((edge.from === prev && edge.to === tail) || (!edge.directed && edge.to === prev && edge.from === tail))) {
        state.path.pop();
        renderAll();
        return;
      }
      const nextId = edge.from === tail ? edge.to : !edge.directed && edge.to === tail ? edge.from : null;
      if (nextId && canWalkEdge(g, state.path, nextId)) {
        state.path.push(nextId);
        renderAll();
      }
      return;
    }

    if (g.type === 'mst') {
      const idx = state.selectedEdgeIds.indexOf(edgeId);
      if (idx >= 0) {
        state.selectedEdgeIds.splice(idx, 1);
        setFeedback('', `Removed edge ${getNodeLabel(edge.from)}—${getNodeLabel(edge.to)}.`);
        renderAll();
        return;
      }
      if (wouldCreateCycle(g, state.selectedEdgeIds, edgeId)) {
        svgBoard.shakeEdge(edgeId, 400);
        setFeedback(
          'is-invalid',
          `Cycle rejected: adding ${getNodeLabel(edge.from)}—${getNodeLabel(edge.to)} would create a cycle.`
        );
        return;
      }
      state.selectedEdgeIds.push(edgeId);
      setFeedback('', `Added edge ${getNodeLabel(edge.from)}—${getNodeLabel(edge.to)} (weight ${edge.weight}).`);
      renderAll();
      return;
    }

    if (g.type === 'max-flow') {
      const cur = Number(state.flows[edgeId] ?? 0);
      const delta = ev?.shiftKey ? -1 : 1;
      const next = delta > 0 ? Math.min(edge.capacity, cur + 1) : Math.max(0, cur - 1);
      setEdgeFlow(edgeId, next);
    }
  }

  function moveTopoNodeToTarget(sourceId, targetId) {
    const fromIdx = state.order.indexOf(sourceId);
    const toIdx = state.order.indexOf(targetId);
    if (fromIdx < 0 || toIdx < 0 || fromIdx === toIdx) return;
    state.order.splice(fromIdx, 1);
    state.order.splice(toIdx, 0, sourceId);
  }

  function shiftTopoNode(nodeId, delta) {
    const idx = state.order.indexOf(nodeId);
    const nextIdx = idx + delta;
    if (idx < 0 || nextIdx < 0 || nextIdx >= state.order.length) return;
    [state.order[idx], state.order[nextIdx]] = [state.order[nextIdx], state.order[idx]];
    state.selectedNodeId = null;
    renderAll();
  }

  function setEdgeFlow(edgeId, value) {
    stopReplayIfActive();
    state.activeHint = null;
    const numeric = Math.max(0, Math.round(Number(value) || 0));
    state.flows[edgeId] = numeric;
    state.flowState = computeFlowState(state.graph, state.flows);
    if (state.flowState.violations.length > 0) {
      setFeedback('is-warn', state.flowState.violations[0].message);
    } else {
      setFeedback('', `Total net flow: ${state.flowState.totalFlow}.`);
    }
    renderAll();
  }

  function computeLiveMetric() {
    const g = state.graph;
    if (g.type === 'shortest-path') {
      let sum = 0;
      for (let i = 0; i < state.path.length - 1; i++) {
        const u = state.path[i];
        const v = state.path[i + 1];
        let best = null;
        for (const e of g.edges) {
          const match = e.directed
            ? e.from === u && e.to === v
            : (e.from === u && e.to === v) || (e.to === u && e.from === v);
          if (match && (!best || e.weight < best.weight)) best = e;
        }
        if (best) sum += best.weight;
      }
      return `${sum}`;
    }
    if (g.type === 'mst') {
      const edgeMap = new Map(g.edges.map((e) => [e.id, e]));
      const total = state.selectedEdgeIds.reduce((acc, id) => acc + (edgeMap.get(id)?.weight ?? 0), 0);
      return `${total} (${state.selectedEdgeIds.length}/${g.nodes.length - 1})`;
    }
    if (g.type === 'topo-sort') {
      return `${state.order.length} tasks`;
    }
    if (g.type === 'max-flow') {
      const fs = state.flowState ?? computeFlowState(g, state.flows);
      return `${fs.totalFlow}`;
    }
    return '0';
  }

  function renderCampaignBar() {
    let totalStars = 0;
    for (const w of worlds) {
      for (const lvl of w.levels) {
        totalStars += progress.levels[lvl.id]?.stars ?? 0;
      }
    }
    els.totalStarsValue.textContent = `${totalStars} / ${worlds.length * 5 * 3}`;

    els.worldTabs.replaceChildren();
    worlds.forEach((world, wIdx) => {
      const wStars = world.levels.reduce((acc, lvl) => acc + (progress.levels[lvl.id]?.stars ?? 0), 0);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'aa-world-tab world-tab';
      btn.setAttribute('role', 'tab');
      btn.setAttribute('data-world-id', world.id);
      btn.setAttribute('data-world-type', world.type);
      const isSelected = state.mode === 'campaign' && state.activeWorldIdx === wIdx;
      btn.setAttribute('aria-selected', String(isSelected));
      if (isSelected) btn.classList.add('is-active');

      const top = document.createElement('span');
      top.className = 'aa-world-tab-top';
      const worldNumSpan = document.createElement('span');
      worldNumSpan.textContent = `World ${world.worldNumber}`;
      const worldStarSpan = document.createElement('span');
      worldStarSpan.textContent = `★ ${wStars}/15`;
      top.appendChild(worldNumSpan);
      top.appendChild(worldStarSpan);

      const title = document.createElement('span');
      title.className = 'aa-world-tab-title';
      title.textContent = world.title;

      btn.appendChild(top);
      btn.appendChild(title);
      btn.addEventListener('click', () => loadCampaignLevel(wIdx, 0));
      els.worldTabs.appendChild(btn);
    });

    const activeWorld = worlds[state.activeWorldIdx];
    els.levelList.replaceChildren();
    activeWorld.levels.forEach((lvl, lIdx) => {
      const lvlStars = progress.levels[lvl.id]?.stars ?? 0;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'aa-level-pill level-pill';
      btn.setAttribute('data-level-id', lvl.id);
      const isActive = state.mode === 'campaign' && state.activeLevelIdx === lIdx;
      if (isActive) btn.classList.add('is-active');

      const numSpan = document.createElement('span');
      numSpan.className = 'aa-level-pill-num';
      numSpan.textContent = `${lvl.levelNumber}.`;

      const nameSpan = document.createElement('span');
      nameSpan.className = 'aa-level-pill-name';
      nameSpan.textContent = lvl.title;

      const starSpan = document.createElement('span');
      starSpan.className = 'aa-level-pill-stars';
      starSpan.textContent = formatStars(lvlStars);

      btn.appendChild(numSpan);
      btn.appendChild(nameSpan);
      btn.appendChild(starSpan);
      btn.addEventListener('click', () => loadCampaignLevel(state.activeWorldIdx, lIdx));
      els.levelList.appendChild(btn);
    });

    const currentBestStars =
      state.mode === 'campaign' && state.levelId
        ? progress.levels[state.levelId]?.stars ?? 0
        : state.mode === 'daily' && state.dailyDate
          ? progress.daily[state.dailyDate]?.stars ?? 0
          : 0;
    els.levelStarsDisplay.textContent = formatStars(currentBestStars);
    els.dailyBtn.classList.toggle('is-active', state.mode === 'daily');
  }

  function renderSidePanel() {
    const g = state.graph;
    const body = els.modePanelBody;
    body.replaceChildren();

    if (g.type === 'shortest-path') {
      els.modePanelTitle.textContent = 'Walked Path';
      els.modePanelMeta.textContent = `${getNodeLabel(g.start)} → ${getNodeLabel(g.target)}`;

      const chips = document.createElement('div');
      chips.className = 'aa-trail-chips';
      state.path.forEach((id, idx) => {
        const chip = document.createElement('span');
        chip.className = 'aa-trail-chip pill';
        chip.textContent = idx === 0 ? getNodeLabel(id) : `→ ${getNodeLabel(id)}`;
        chips.appendChild(chip);
      });
      body.appendChild(chips);

      const undoBtn = document.createElement('button');
      undoBtn.type = 'button';
      undoBtn.className = 'aa-btn aa-btn-sm aa-btn-secondary';
      undoBtn.id = 'path-undo-btn';
      undoBtn.textContent = 'Step Back';
      undoBtn.disabled = state.path.length <= 1;
      undoBtn.addEventListener('click', () => {
        if (state.path.length > 1) {
          state.path.pop();
          renderAll();
        }
      });
      body.appendChild(undoBtn);
      return;
    }

    if (g.type === 'mst') {
      els.modePanelTitle.textContent = 'Selected Cable Edges';
      els.modePanelMeta.textContent = `${state.selectedEdgeIds.length} / ${g.nodes.length - 1} needed`;

      if (state.selectedEdgeIds.length === 0) {
        const empty = document.createElement('p');
        empty.className = 'aa-empty-hint';
        empty.textContent = 'Click edges on the graph to connect all nodes without cycles.';
        body.appendChild(empty);
        return;
      }

      const list = document.createElement('div');
      list.className = 'aa-edge-list';
      const edgeMap = new Map(g.edges.map((e) => [e.id, e]));
      for (const edgeId of state.selectedEdgeIds) {
        const edge = edgeMap.get(edgeId);
        if (!edge) continue;
        const row = document.createElement('div');
        row.className = 'aa-edge-chip-row';
        row.setAttribute('data-selected-edge-id', edgeId);

        const label = document.createElement('span');
        label.textContent = `${getNodeLabel(edge.from)} — ${getNodeLabel(edge.to)} (w=${edge.weight})`;

        const rm = document.createElement('button');
        rm.type = 'button';
        rm.className = 'aa-icon-btn';
        rm.setAttribute('aria-label', `Remove edge ${getNodeLabel(edge.from)} to ${getNodeLabel(edge.to)}`);
        rm.textContent = '×';
        rm.addEventListener('click', () => {
          state.selectedEdgeIds = state.selectedEdgeIds.filter((id) => id !== edgeId);
          renderAll();
        });

        row.appendChild(label);
        row.appendChild(rm);
        list.appendChild(row);
      }
      body.appendChild(list);
      return;
    }

    if (g.type === 'topo-sort') {
      els.modePanelTitle.textContent = 'Task Execution Order';
      els.modePanelMeta.textContent = 'Top runs first';

      const cue = document.createElement('p');
      cue.className = 'aa-empty-hint aa-rule-cue';
      cue.id = 'topo-priority-cue';
      cue.textContent = 'Break ties alphabetically (A before B) for 3★ optimal schedule';
      body.appendChild(cue);

      const prereqs = new Map(g.nodes.map((n) => [n.id, []]));
      for (const e of g.edges) {
        prereqs.get(e.to)?.push(getNodeLabel(e.from));
      }

      const ul = document.createElement('ul');
      ul.className = 'aa-topo-list';
      ul.id = 'topo-list';

      state.order.forEach((nodeId, idx) => {
        const label = getNodeLabel(nodeId);
        const reqs = prereqs.get(nodeId) ?? [];
        const li = document.createElement('li');
        li.className = 'aa-topo-card task-card';
        if (state.selectedNodeId === nodeId) li.classList.add('is-selected');
        li.setAttribute('draggable', 'true');
        li.setAttribute('data-node-id', nodeId);
        li.setAttribute('data-index', String(idx));

        li.addEventListener('dragstart', (ev) => {
          state.dragNodeId = nodeId;
          li.classList.add('is-dragging');
          if (ev.dataTransfer) {
            ev.dataTransfer.effectAllowed = 'move';
            ev.dataTransfer.setData('text/plain', nodeId);
          }
        });
        li.addEventListener('dragend', () => {
          state.dragNodeId = null;
          li.classList.remove('is-dragging');
        });
        li.addEventListener('dragover', (ev) => {
          ev.preventDefault();
          li.classList.add('is-drop-target');
        });
        li.addEventListener('dragleave', () => {
          li.classList.remove('is-drop-target');
        });
        li.addEventListener('drop', (ev) => {
          ev.preventDefault();
          li.classList.remove('is-drop-target');
          const dragged = state.dragNodeId || ev.dataTransfer?.getData('text/plain');
          if (dragged && dragged !== nodeId) {
            stopReplayIfActive();
            moveTopoNodeToTarget(dragged, nodeId);
            state.selectedNodeId = null;
            renderAll();
          }
        });

        const mainBtn = document.createElement('div');
        mainBtn.className = 'aa-topo-card-main';
        mainBtn.addEventListener('click', () => {
          stopReplayIfActive();
          if (!state.selectedNodeId) {
            state.selectedNodeId = nodeId;
          } else if (state.selectedNodeId === nodeId) {
            state.selectedNodeId = null;
          } else {
            moveTopoNodeToTarget(state.selectedNodeId, nodeId);
            state.selectedNodeId = null;
          }
          renderAll();
        });

        const rank = document.createElement('span');
        rank.className = 'aa-topo-rank';
        rank.textContent = String(idx + 1);

        const info = document.createElement('div');
        info.className = 'aa-topo-info';
        const nameEl = document.createElement('span');
        nameEl.className = 'aa-topo-name';
        nameEl.textContent = `Task ${label}`;

        const depsEl = document.createElement('span');
        depsEl.className = 'aa-topo-deps';
        depsEl.textContent = reqs.length > 0 ? `Needs: ${reqs.join(', ')}` : 'No prerequisites';

        info.appendChild(nameEl);
        info.appendChild(depsEl);
        mainBtn.appendChild(rank);
        mainBtn.appendChild(info);

        const actions = document.createElement('div');
        actions.className = 'aa-topo-actions';

        const upBtn = document.createElement('button');
        upBtn.type = 'button';
        upBtn.className = 'aa-icon-btn';
        upBtn.setAttribute('data-action', 'move-up');
        upBtn.setAttribute('aria-label', `Move ${label} up`);
        upBtn.textContent = '↑';
        upBtn.disabled = idx === 0;
        upBtn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          stopReplayIfActive();
          shiftTopoNode(nodeId, -1);
        });

        const downBtn = document.createElement('button');
        downBtn.type = 'button';
        downBtn.className = 'aa-icon-btn';
        downBtn.setAttribute('data-action', 'move-down');
        downBtn.setAttribute('aria-label', `Move ${label} down`);
        downBtn.textContent = '↓';
        downBtn.disabled = idx === state.order.length - 1;
        downBtn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          stopReplayIfActive();
          shiftTopoNode(nodeId, 1);
        });

        actions.appendChild(upBtn);
        actions.appendChild(downBtn);
        li.appendChild(mainBtn);
        li.appendChild(actions);
        ul.appendChild(li);
      });

      body.appendChild(ul);
      return;
    }

    if (g.type === 'max-flow') {
      const fs = state.flowState ?? computeFlowState(g, state.flows);
      state.flowState = fs;
      els.modePanelTitle.textContent = 'Pipe Flows & Conservation';
      els.modePanelMeta.textContent = fs.valid ? `Balanced (${fs.totalFlow})` : `${fs.violations.length} issue(s)`;

      const list = document.createElement('div');
      list.className = 'aa-flow-list';
      list.id = 'flow-controls';

      for (const edge of g.edges) {
        const es = fs.edgeStates[edge.id];
        const row = document.createElement('div');
        row.className = 'aa-flow-row';
        row.setAttribute('data-edge-id', edge.id);
        if (es?.overCapacity) row.classList.add('is-overcap');
        else if (es?.saturated) row.classList.add('is-saturated');

        const info = document.createElement('div');
        info.className = 'aa-flow-edge-info';
        const nameEl = document.createElement('span');
        nameEl.className = 'aa-flow-edge-name';
        nameEl.textContent = `${getNodeLabel(edge.from)} → ${getNodeLabel(edge.to)}`;
        const capEl = document.createElement('span');
        capEl.className = 'aa-flow-edge-cap';
        capEl.textContent = `${es.flow} / ${es.capacity}`;
        info.appendChild(nameEl);
        info.appendChild(capEl);

        const stepper = document.createElement('div');
        stepper.className = 'aa-flow-stepper';

        const decBtn = document.createElement('button');
        decBtn.type = 'button';
        decBtn.className = 'aa-icon-btn';
        decBtn.setAttribute('data-action', 'dec');
        decBtn.setAttribute('aria-label', `Decrease flow on ${getNodeLabel(edge.from)} to ${getNodeLabel(edge.to)}`);
        decBtn.textContent = '-';
        decBtn.disabled = es.flow <= 0;
        decBtn.addEventListener('click', () => setEdgeFlow(edge.id, es.flow - 1));

        const input = document.createElement('input');
        input.type = 'number';
        input.className = 'aa-flow-input';
        input.min = '0';
        input.value = String(es.flow);
        input.setAttribute('aria-label', `Flow on ${getNodeLabel(edge.from)} to ${getNodeLabel(edge.to)}`);
        input.addEventListener('change', () => setEdgeFlow(edge.id, input.value));

        const incBtn = document.createElement('button');
        incBtn.type = 'button';
        incBtn.className = 'aa-icon-btn';
        incBtn.setAttribute('data-action', 'inc');
        incBtn.setAttribute('aria-label', `Increase flow on ${getNodeLabel(edge.from)} to ${getNodeLabel(edge.to)}`);
        incBtn.textContent = '+';
        incBtn.addEventListener('click', () => setEdgeFlow(edge.id, es.flow + 1));

        stepper.appendChild(decBtn);
        stepper.appendChild(input);
        stepper.appendChild(incBtn);

        row.appendChild(info);
        row.appendChild(stepper);
        list.appendChild(row);
      }
      body.appendChild(list);

      const balanceWrap = document.createElement('div');
      balanceWrap.className = 'aa-node-balance-list';
      for (const node of g.nodes) {
        if (node.id === g.source || node.id === g.sink) continue;
        const ns = fs.nodeStates[node.id];
        const pill = document.createElement('span');
        pill.className = 'aa-node-balance-pill pill';
        pill.classList.add(ns.balanced ? 'is-balanced' : 'is-unbalanced');
        pill.textContent = `${getNodeLabel(node.id)}: ${ns.inFlow}→${ns.outFlow}`;
        balanceWrap.appendChild(pill);
      }
      body.appendChild(balanceWrap);

      if (fs.violations.length > 0) {
        const vList = document.createElement('ul');
        vList.className = 'aa-violations-list';
        for (const v of fs.violations.slice(0, 3)) {
          const item = document.createElement('li');
          item.textContent = v.message;
          vList.appendChild(item);
        }
        body.appendChild(vList);
      }
    }
  }

  function renderAll() {
    els.hintsLeft.textContent = String(state.hintsLeft);
    els.hintBtn.disabled = state.hintsLeft <= 0;
    els.liveMetricValue.textContent = computeLiveMetric();

    if (!state.replayActive) {
      svgBoard.render(state.graph, {
        path: state.path,
        selectedEdgeIds: state.selectedEdgeIds,
        order: state.order,
        selectedNodeId: state.selectedNodeId,
        flows: state.flows,
        flowState: state.flowState,
        hint: state.activeHint,
      });
    }

    renderSidePanel();
    renderCampaignBar();
  }

  els.hintBtn.addEventListener('click', () => {
    if (state.hintsLeft <= 0) return;
    stopReplayIfActive();
    const hint = getHint(state.graph, getPlayerInput());
    state.hintsLeft -= 1;
    state.activeHint = hint;
    setFeedback('is-hint', `Hint: ${hint.caption}`);
    renderAll();
  });

  els.resetBtn.addEventListener('click', () => {
    resetPuzzleInput();
  });

  els.submitBtn.addEventListener('click', () => {
    stopReplayIfActive();
    const result = validateSolution(state.graph, getPlayerInput());
    if (result.valid) {
      if (state.mode === 'campaign' && state.levelId) {
        const prev = progress.levels[state.levelId]?.stars ?? 0;
        if (result.stars > prev) {
          progress.levels[state.levelId] = { stars: result.stars, bestCost: result.cost };
          saveProgress(progress);
        }
      } else if (state.mode === 'daily' && state.dailyDate) {
        const prev = progress.daily[state.dailyDate]?.stars ?? 0;
        if (result.stars > prev) {
          progress.daily[state.dailyDate] = { stars: result.stars, bestCost: result.cost };
          saveProgress(progress);
        }
      }
      setFeedback('is-valid', result.reason, result.stars);
    } else {
      setFeedback('is-invalid', result.reason, 0);
    }
    renderCampaignBar();
  });

  els.beatMachineBtn.addEventListener('click', () => {
    if (!state.replayController) return;
    const rs = state.replayController.getState();
    if (rs.playing) {
      state.replayController.pause();
    } else {
      if (rs.index < 0 || rs.index >= rs.total - 1) {
        state.replayController.goTo(0);
      }
      state.replayController.play();
    }
  });

  els.dailyBtn.addEventListener('click', () => {
    loadDailyChallenge();
  });

  els.customSeedForm.addEventListener('submit', (ev) => {
    ev.preventDefault();
    loadCustomPuzzle(els.customType.value, els.customSeed.value, els.customDifficulty.value);
  });

  // Boot from URL params if provided, otherwise World 1 Level 1
  const params = new URLSearchParams(window.location.search);
  const qPuzzle = params.get('puzzle');
  const qType = params.get('type');
  const qSeed = params.get('seed');
  const qDiff = params.get('difficulty');
  const qDaily = params.get('daily');
  const qWorld = params.get('world');
  const qLevel = params.get('level');

  if (qPuzzle !== null) {
    const parsed = parsePuzzleParam(qPuzzle);
    if (parsed.ok) {
      loadExplicitPuzzle(parsed.graph);
    } else {
      stripBadQueryParams(['puzzle']);
      loadCampaignLevel(0, 0, {
        initialFeedback: { kind: 'is-invalid', message: parsed.error },
      });
    }
  } else if (qDaily !== null) {
    loadDailyChallenge(qDaily || undefined);
  } else if (qType && qSeed !== null) {
    if (Object.prototype.hasOwnProperty.call(TYPE_META, qType)) {
      els.customType.value = qType;
      els.customSeed.value = qSeed;
      if (qDiff) els.customDifficulty.value = qDiff;
      loadCustomPuzzle(qType, qSeed, qDiff ?? 2);
    } else {
      stripBadQueryParams(['type', 'seed', 'difficulty']);
      loadCampaignLevel(0, 0, {
        initialFeedback: {
          kind: 'is-invalid',
          message: `Unsupported puzzle type "${qType}" in URL parameter.`,
        },
      });
    }
  } else {
    const wIdx = qWorld !== null ? Math.max(0, Math.min(worlds.length - 1, Number(qWorld) || 0)) : 0;
    const lIdx = qLevel !== null ? Math.max(0, Math.min(4, Number(qLevel) || 0)) : 0;
    loadCampaignLevel(wIdx, lIdx);
  }
}

initApp();
