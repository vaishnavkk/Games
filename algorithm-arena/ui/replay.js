/**
 * Beat the Machine — Step-by-Step Algorithm Replay Controller.
 * Owned by @feel. Pure ES module with smooth 60fps SVG class & stroke-dashoffset orchestration.
 */

const BASE_STEP_MS = 900;
const EXTRA_CLASSES = [
  'is-frontier',
  'is-flowing',
  'is-accept-pulse',
  'is-path-draw',
  'is-shaking',
];
const FALLBACK_REPLAY_CLASSES = [
  'is-visited',
  'is-active',
  'is-accepted',
  'is-rejected',
];

function buildLabelMap(graph) {
  const map = new Map();
  for (const node of graph?.nodes ?? []) {
    map.set(node.id, node.label ?? node.id);
  }
  return map;
}

function getEdgeLine(edgeEl) {
  if (!edgeEl) return null;
  return edgeEl.querySelector('.edge-line');
}

function measureEdgeLength(edgeEl) {
  const line = getEdgeLine(edgeEl);
  if (!line) return 0;
  if (typeof line.getTotalLength === 'function') {
    try {
      const len = line.getTotalLength();
      if (Number.isFinite(len) && len > 0) return len;
    } catch {
      // Fallback to coordinate math below if SVG element is detached
    }
  }
  const x1 = Number(line.getAttribute('x1'));
  const y1 = Number(line.getAttribute('y1'));
  const x2 = Number(line.getAttribute('x2'));
  const y2 = Number(line.getAttribute('y2'));
  if ([x1, y1, x2, y2].every(Number.isFinite)) {
    return Math.hypot(x2 - x1, y2 - y1);
  }
  return 0;
}

function resolveNodeEl(svgBoard, id) {
  if (!svgBoard || !id) return null;
  if (typeof svgBoard.getNodeElement === 'function') {
    return svgBoard.getNodeElement(id);
  }
  return svgBoard.svgRoot?.querySelector(`.graph-node[data-node-id="${CSS.escape(id)}"]`) ?? null;
}

function resolveEdgeEl(svgBoard, id) {
  if (!svgBoard || !id) return null;
  if (typeof svgBoard.getEdgeElement === 'function') {
    return svgBoard.getEdgeElement(id);
  }
  return svgBoard.svgRoot?.querySelector(`.graph-edge[data-edge-id="${CSS.escape(id)}"]`) ?? null;
}

function createBadge(text, extraClass = '') {
  const span = document.createElement('span');
  span.className = extraClass ? `replay-badge ${extraClass}` : 'replay-badge';
  span.textContent = text;
  return span;
}

/**
 * Create a step-by-step replay controller for Beat the Machine.
 * @param {object} config
 * @param {object} config.graph
 * @param {object} config.solutionData
 * @param {object} config.svgBoard
 * @param {object} [config.elements]
 * @param {(state: object) => void} [config.onStepChange]
 */
export function createReplayController({
  graph,
  solutionData,
  svgBoard,
  elements = {},
  onStepChange,
} = {}) {
  const steps = Array.isArray(solutionData?.steps) ? solutionData.steps : [];
  const labels = buildLabelMap(graph);

  let stepIndex = -1;
  let playing = false;
  let speed = 1;
  let timerId = null;
  let rafIds = [];
  let transientTimers = [];
  let destroyed = false;

  const {
    playBtn,
    prevBtn,
    nextBtn,
    resetBtn,
    speedSelect,
    captionEl,
    stepCounterEl,
    queueEl,
  } = elements;

  if (speedSelect) {
    const initialSpeed = Number(speedSelect.value);
    if (Number.isFinite(initialSpeed) && initialSpeed > 0) {
      speed = Math.min(8, Math.max(0.25, initialSpeed));
    }
  }

  function clearScheduledWork() {
    if (timerId !== null) {
      clearTimeout(timerId);
      timerId = null;
    }
    for (const id of rafIds) {
      cancelAnimationFrame(id);
    }
    rafIds = [];
    for (const tid of transientTimers) {
      clearTimeout(tid);
    }
    transientTimers = [];
  }

  function clearLayeredSvgClasses() {
    const root = svgBoard?.svgRoot;
    if (!root) return;
    const allTargets = root.querySelectorAll('.graph-node, .graph-edge');
    for (const el of allTargets) {
      el.classList.remove(...EXTRA_CLASSES);
      if (typeof svgBoard?.applyReplayState !== 'function') {
        el.classList.remove(...FALLBACK_REPLAY_CLASSES);
      }
      const line = getEdgeLine(el);
      if (line) {
        line.style.strokeDasharray = '';
        line.style.strokeDashoffset = '';
      }
    }
  }

  function animateEdgeDraw(edgeEl) {
    const line = getEdgeLine(edgeEl);
    if (!line) return;
    const len = measureEdgeLength(edgeEl);
    if (len <= 0) return;

    edgeEl.classList.add('is-path-draw');
    line.style.strokeDasharray = `${len}`;
    line.style.strokeDashoffset = `${len}`;
    // Commit initial dashoffset before transitioning to 0 at 60fps
    line.getBoundingClientRect();

    const frameId = requestAnimationFrame(() => {
      if (destroyed) return;
      line.style.strokeDashoffset = '0';
      const cleanupId = setTimeout(() => {
        if (destroyed) return;
        line.style.strokeDasharray = '';
        line.style.strokeDashoffset = '';
      }, 450);
      transientTimers.push(cleanupId);
    });
    rafIds.push(frameId);
  }

  function renderQueueBadges(step) {
    if (!queueEl) return;
    queueEl.replaceChildren();

    if (!step) {
      queueEl.classList.add('is-empty');
      return;
    }
    queueEl.classList.remove('is-empty');

    const puzzleType = graph?.type;
    if (puzzleType === 'topo-sort') {
      const qTitle = createBadge('Queue', 'is-label');
      queueEl.appendChild(qTitle);
      if (step.queue?.length) {
        for (const id of step.queue) {
          const cls = id === step.activeNode ? 'is-active' : 'is-frontier';
          queueEl.appendChild(createBadge(labels.get(id) ?? id, cls));
        }
      } else {
        queueEl.appendChild(createBadge('empty', 'is-muted'));
      }
      if (step.order?.length) {
        queueEl.appendChild(createBadge('Order', 'is-label'));
        for (const id of step.order) {
          const cls = id === step.activeNode ? 'is-active' : 'is-accepted';
          queueEl.appendChild(createBadge(labels.get(id) ?? id, cls));
        }
      }
      return;
    }

    if (puzzleType === 'shortest-path') {
      queueEl.appendChild(createBadge('Frontier', 'is-label'));
      if (step.queue?.length) {
        for (const id of step.queue) {
          const d = step.distances?.[id];
          const text = d !== null && d !== undefined ? `${labels.get(id) ?? id}:${d}` : (labels.get(id) ?? id);
          const cls = id === step.activeNode ? 'is-active' : 'is-frontier';
          queueEl.appendChild(createBadge(text, cls));
        }
      } else {
        queueEl.appendChild(createBadge('settled', 'is-accepted'));
      }
      if (step.totalCost !== null && step.totalCost !== undefined) {
        queueEl.appendChild(createBadge(`Cost ${step.totalCost}`, 'is-accepted'));
      }
      return;
    }

    if (puzzleType === 'mst') {
      const needed = Math.max(0, (graph?.nodes?.length ?? 1) - 1);
      const count = step.acceptedEdges?.length ?? 0;
      queueEl.appendChild(createBadge(`Edges ${count}/${needed}`, count === needed ? 'is-accepted' : 'is-frontier'));
      queueEl.appendChild(createBadge(`Weight ${step.totalCost ?? 0}`, 'is-accepted'));
      return;
    }

    if (puzzleType === 'max-flow') {
      queueEl.appendChild(createBadge(`Flow ${step.totalFlow ?? 0}`, 'is-accepted'));
      const satCount = step.acceptedEdges?.length ?? 0;
      queueEl.appendChild(createBadge(`Saturated ${satCount}`, satCount > 0 ? 'is-frontier' : ''));
    }
  }

  function updateChrome(step) {
    if (captionEl) {
      if (step) {
        captionEl.textContent = step.caption || '';
        captionEl.dataset.stepType = step.type || '';
      } else {
        captionEl.textContent = steps.length
          ? `Ready to replay Beat the Machine (${steps.length} steps). Press Play or Next Step.`
          : 'No replay steps available for this puzzle.';
        captionEl.dataset.stepType = 'idle';
      }
    }

    if (stepCounterEl) {
      stepCounterEl.textContent = `${Math.max(0, stepIndex + 1)} / ${steps.length}`;
    }

    if (playBtn) {
      playBtn.classList.toggle('is-playing', playing);
      playBtn.setAttribute('aria-pressed', playing ? 'true' : 'false');
      playBtn.disabled = steps.length === 0;
      const labelSpan = playBtn.querySelector('[data-replay-label]');
      if (labelSpan) {
        labelSpan.textContent = playing ? 'Pause' : 'Play';
      } else {
        playBtn.textContent = playing ? 'Pause' : 'Play';
      }
    }

    if (prevBtn) {
      prevBtn.disabled = steps.length === 0 || stepIndex < 0;
    }
    if (nextBtn) {
      nextBtn.disabled = steps.length === 0 || stepIndex >= steps.length - 1;
    }
    if (resetBtn) {
      resetBtn.disabled = steps.length === 0 || (stepIndex < 0 && !playing);
    }

    renderQueueBadges(step);
  }

  function applyStepVisuals(idx, prevIdx) {
    clearLayeredSvgClasses();

    if (idx < 0 || !steps[idx]) {
      svgBoard?.clearReplayState?.();
      updateChrome(null);
      return;
    }

    const step = steps[idx];
    const prevStep = prevIdx >= 0 ? steps[prevIdx] : null;

    if (typeof svgBoard?.applyReplayState === 'function') {
      svgBoard.applyReplayState(step);
    } else {
      // Defensive fallback if svgBoard omits applyReplayState
      for (const id of step.visitedNodes ?? []) {
        resolveNodeEl(svgBoard, id)?.classList.add('is-visited');
      }
      for (const id of step.activeNodes ?? []) {
        resolveNodeEl(svgBoard, id)?.classList.add('is-active');
      }
      for (const id of step.acceptedEdges ?? []) {
        resolveEdgeEl(svgBoard, id)?.classList.add('is-accepted');
      }
      for (const id of step.rejectedEdges ?? []) {
        resolveEdgeEl(svgBoard, id)?.classList.add('is-rejected');
      }
      for (const id of step.activeEdges ?? []) {
        resolveEdgeEl(svgBoard, id)?.classList.add('is-active');
      }
    }

    for (const id of step.frontierNodes ?? []) {
      resolveNodeEl(svgBoard, id)?.classList.add('is-frontier');
    }

    const prevAccepted = new Set(prevStep?.acceptedEdges ?? []);
    const prevActive = new Set(prevStep?.activeEdges ?? []);

    if (graph?.type === 'max-flow' && step.type === 'augment') {
      for (const id of step.activeEdges ?? []) {
        resolveEdgeEl(svgBoard, id)?.classList.add('is-flowing');
      }
    } else if (step.type === 'reject') {
      for (const id of step.activeEdges ?? []) {
        const edgeEl = resolveEdgeEl(svgBoard, id);
        if (edgeEl) {
          edgeEl.classList.add('is-rejected');
          if (typeof svgBoard?.shakeEdge === 'function') {
            svgBoard.shakeEdge(id, 400);
          } else {
            edgeEl.classList.add('is-shaking');
            const tid = setTimeout(() => edgeEl.classList.remove('is-shaking'), 400);
            transientTimers.push(tid);
          }
        }
      }
    } else if (step.type === 'skip') {
      for (const id of step.activeEdges ?? []) {
        resolveEdgeEl(svgBoard, id)?.classList.add('is-rejected');
      }
    } else {
      const drawCandidates = new Set();
      for (const id of step.activeEdges ?? []) {
        if (!prevActive.has(id)) drawCandidates.add(id);
      }
      for (const id of step.acceptedEdges ?? []) {
        if (!prevAccepted.has(id)) drawCandidates.add(id);
      }
      for (const id of drawCandidates) {
        const edgeEl = resolveEdgeEl(svgBoard, id);
        if (!edgeEl) continue;
        if (graph?.type === 'mst' && step.type === 'accept') {
          edgeEl.classList.add('is-accept-pulse');
        }
        animateEdgeDraw(edgeEl);
      }
    }

    updateChrome(step);
  }

  function getState() {
    return {
      index: stepIndex,
      total: steps.length,
      step: stepIndex >= 0 ? steps[stepIndex] ?? null : null,
      playing,
      speed,
    };
  }

  function emitChange() {
    if (typeof onStepChange === 'function') {
      onStepChange(getState());
    }
  }

  function scheduleNextTick() {
    if (timerId !== null) {
      clearTimeout(timerId);
      timerId = null;
    }
    if (!playing || destroyed) return;
    if (stepIndex >= steps.length - 1) {
      playing = false;
      updateChrome(steps[stepIndex] ?? null);
      emitChange();
      return;
    }
    const delay = Math.max(120, Math.round(BASE_STEP_MS / speed));
    timerId = setTimeout(() => {
      timerId = null;
      if (!playing || destroyed) return;
      if (stepIndex < steps.length - 1) {
        goTo(stepIndex + 1);
        scheduleNextTick();
      } else {
        pause();
      }
    }, delay);
  }

  function goTo(targetIndex) {
    if (destroyed) return getState();
    const clamped = Math.max(-1, Math.min(steps.length - 1, Number(targetIndex)));
    const prevIdx = stepIndex;
    stepIndex = clamped;
    applyStepVisuals(stepIndex, prevIdx);
    emitChange();
    return getState();
  }

  function play() {
    if (destroyed || steps.length === 0 || playing) return getState();
    playing = true;
    if (stepIndex >= steps.length - 1) {
      stepIndex = -1;
    }
    if (stepIndex < 0) {
      goTo(0);
    } else {
      updateChrome(steps[stepIndex] ?? null);
      emitChange();
    }
    scheduleNextTick();
    return getState();
  }

  function pause() {
    if (timerId !== null) {
      clearTimeout(timerId);
      timerId = null;
    }
    if (!playing) return getState();
    playing = false;
    updateChrome(stepIndex >= 0 ? steps[stepIndex] ?? null : null);
    emitChange();
    return getState();
  }

  function toggle() {
    return playing ? pause() : play();
  }

  function next() {
    if (playing) pause();
    if (stepIndex < steps.length - 1) {
      return goTo(stepIndex + 1);
    }
    return getState();
  }

  function prev() {
    if (playing) pause();
    if (stepIndex > -1) {
      return goTo(stepIndex - 1);
    }
    return getState();
  }

  function reset() {
    if (timerId !== null) {
      clearTimeout(timerId);
      timerId = null;
    }
    playing = false;
    return goTo(-1);
  }

  function setSpeed(mult) {
    const parsed = Number(mult);
    if (!Number.isFinite(parsed) || parsed <= 0) return speed;
    speed = Math.min(8, Math.max(0.25, parsed));
    if (speedSelect) {
      const strVal = String(speed);
      const hasOption = Array.from(speedSelect.options ?? []).some((opt) => opt.value === strVal);
      if (hasOption) speedSelect.value = strVal;
    }
    if (playing) {
      scheduleNextTick();
    }
    emitChange();
    return speed;
  }

  const onPlayClick = () => toggle();
  const onPrevClick = () => prev();
  const onNextClick = () => next();
  const onResetClick = () => reset();
  const onSpeedChange = (e) => setSpeed(e.target.value);

  playBtn?.addEventListener('click', onPlayClick);
  prevBtn?.addEventListener('click', onPrevClick);
  nextBtn?.addEventListener('click', onNextClick);
  resetBtn?.addEventListener('click', onResetClick);
  speedSelect?.addEventListener('change', onSpeedChange);

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    playing = false;
    clearScheduledWork();
    playBtn?.removeEventListener('click', onPlayClick);
    prevBtn?.removeEventListener('click', onPrevClick);
    nextBtn?.removeEventListener('click', onNextClick);
    resetBtn?.removeEventListener('click', onResetClick);
    speedSelect?.removeEventListener('change', onSpeedChange);
    clearLayeredSvgClasses();
    svgBoard?.clearReplayState?.();
  }

  // Initialize chrome to idle state (-1)
  updateChrome(null);

  return {
    play,
    pause,
    toggle,
    next,
    prev,
    reset,
    goTo,
    setSpeed,
    getState,
    destroy,
  };
}
