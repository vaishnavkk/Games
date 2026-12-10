const SVG_NS = 'http://www.w3.org/2000/svg';
const NODE_RADIUS = 22;

const REPLAY_CLASSES = [
  'is-visited',
  'is-active',
  'is-accepted',
  'is-rejected',
  'is-path-draw',
  'is-frontier',
  'is-hint',
];

const MODE_CLASSES = [
  'is-selected',
  'is-start',
  'is-target',
  'is-source',
  'is-sink',
  'is-balanced',
  'is-unbalanced',
  'is-saturated',
  'is-overcap',
  'is-hint',
];

function svgEl(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [key, val] of Object.entries(attrs)) {
    if (val !== undefined && val !== null) {
      el.setAttribute(key, String(val));
    }
  }
  return el;
}

function edgeMatchesPair(edge, u, v) {
  if (edge.directed) {
    return edge.from === u && edge.to === v;
  }
  return (edge.from === u && edge.to === v) || (edge.to === u && edge.from === v);
}

function resolvePathEdgeIds(graph, path) {
  const ids = new Set();
  if (!Array.isArray(path) || path.length < 2) return ids;
  for (let i = 0; i < path.length - 1; i++) {
    const u = path[i];
    const v = path[i + 1];
    let best = null;
    for (const e of graph.edges) {
      if (edgeMatchesPair(e, u, v) && (!best || e.weight < best.weight)) {
        best = e;
      }
    }
    if (best) ids.add(best.id);
  }
  return ids;
}

function computeSegment(uNode, vNode, directed) {
  const dx = vNode.x - uNode.x;
  const dy = vNode.y - uNode.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;

  const startOffset = Math.min(NODE_RADIUS, len * 0.35);
  const endOffset = Math.min(directed ? NODE_RADIUS + 6 : NODE_RADIUS, len * 0.35);

  const x1 = uNode.x + ux * startOffset;
  const y1 = uNode.y + uy * startOffset;
  const x2 = vNode.x - ux * endOffset;
  const y2 = vNode.y - uy * endOffset;

  const mx = (uNode.x + vNode.x) / 2;
  const my = (uNode.y + vNode.y) / 2;

  return { x1, y1, x2, y2, mx, my, length: Math.hypot(x2 - x1, y2 - y1) };
}

/**
 * Create the interactive SVG graph board controller.
 * @param {SVGSVGElement} svgRoot
 * @param {{ onNodeClick?: (nodeId: string, event: Event) => void, onEdgeClick?: (edgeId: string, event: Event) => void }} [handlers]
 */
export function createSvgBoard(svgRoot, handlers = {}) {
  let currentGraph = null;
  let currentUiState = {};
  const nodeEls = new Map();
  const edgeEls = new Map();
  const shakeTimers = new Map();

  function buildDefs() {
    const defs = svgEl('defs');
    const marker = svgEl('marker', {
      id: 'aa-arrow',
      viewBox: '0 0 10 10',
      refX: '8',
      refY: '5',
      markerWidth: '9',
      markerHeight: '9',
      markerUnits: 'userSpaceOnUse',
      orient: 'auto',
    });
    marker.appendChild(
      svgEl('path', {
        d: 'M 0 1.5 L 9 5 L 0 8.5 z',
        fill: 'context-stroke',
      })
    );
    defs.appendChild(marker);
    return defs;
  }

  function updateEdgeTagText(edgeGroup, text) {
    const label = edgeGroup.querySelector('.edge-label');
    const bg = edgeGroup.querySelector('.edge-tag-bg');
    if (!label || !bg) return;
    label.textContent = text;
    const width = Math.max(26, text.length * 8.2 + 12);
    const cx = Number(edgeGroup.dataset.midX || 0);
    const cy = Number(edgeGroup.dataset.midY || 0);
    bg.setAttribute('x', String(cx - width / 2));
    bg.setAttribute('y', String(cy - 11));
    bg.setAttribute('width', String(width));
    bg.setAttribute('height', '22');
  }

  function buildGraphDom(graph) {
    svgRoot.replaceChildren();
    nodeEls.clear();
    edgeEls.clear();

    const viewWidth = Number.isFinite(graph.width) && graph.width > 0 ? graph.width : 800;
    const viewHeight = Number.isFinite(graph.height) && graph.height > 0 ? graph.height : 520;
    svgRoot.setAttribute('viewBox', `0 0 ${viewWidth} ${viewHeight}`);
    svgRoot.appendChild(buildDefs());

    const edgesLayer = svgEl('g', { class: 'aa-edges-layer' });
    const nodesLayer = svgEl('g', { class: 'aa-nodes-layer' });
    svgRoot.appendChild(edgesLayer);
    svgRoot.appendChild(nodesLayer);

    const nodeMap = new Map(graph.nodes.map((n) => [n.id, n]));

    for (const edge of graph.edges) {
      const u = nodeMap.get(edge.from);
      const v = nodeMap.get(edge.to);
      if (!u || !v) continue;

      const isDirected = Boolean(edge.directed || graph.type === 'topo-sort');
      const seg = computeSegment(u, v, isDirected);
      const g = svgEl('g', {
        class: 'graph-edge',
        'data-edge-id': edge.id,
        'data-from': edge.from,
        'data-to': edge.to,
        'data-mid-x': seg.mx.toFixed(1),
        'data-mid-y': seg.my.toFixed(1),
        role: 'button',
        tabindex: '0',
        'aria-label': `Edge ${u.label ?? u.id} to ${v.label ?? v.id}`,
      });

      const hit = svgEl('line', {
        class: 'edge-hit',
        x1: seg.x1.toFixed(1),
        y1: seg.y1.toFixed(1),
        x2: seg.x2.toFixed(1),
        y2: seg.y2.toFixed(1),
        stroke: 'transparent',
        'stroke-width': '20',
      });

      const lineAttrs = {
        class: 'edge-line',
        x1: seg.x1.toFixed(1),
        y1: seg.y1.toFixed(1),
        x2: seg.x2.toFixed(1),
        y2: seg.y2.toFixed(1),
        'stroke-dasharray': `${seg.length.toFixed(1)}`,
        'stroke-dashoffset': '0',
      };
      if (isDirected) {
        lineAttrs['marker-end'] = 'url(#aa-arrow)';
      }
      const line = svgEl('line', lineAttrs);
      line.style.setProperty('--edge-len', `${seg.length.toFixed(1)}`);

      const tagGroup = svgEl('g', { class: 'edge-tag' });
      const tagBg = svgEl('rect', {
        class: 'edge-tag-bg',
        x: (seg.mx - 14).toFixed(1),
        y: (seg.my - 11).toFixed(1),
        width: '28',
        height: '22',
        rx: '6',
      });
      const tagText = svgEl('text', {
        class: 'edge-label',
        x: seg.mx.toFixed(1),
        y: seg.my.toFixed(1),
        'text-anchor': 'middle',
        'dominant-baseline': 'central',
      });

      tagGroup.appendChild(tagBg);
      tagGroup.appendChild(tagText);
      g.appendChild(hit);
      g.appendChild(line);
      if (graph.type !== 'topo-sort') {
        g.appendChild(tagGroup);
      }

      const triggerEdge = (ev) => {
        ev.stopPropagation();
        handlers.onEdgeClick?.(edge.id, ev);
      };
      g.addEventListener('click', triggerEdge);
      g.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault();
          triggerEdge(ev);
        }
      });

      edgesLayer.appendChild(g);
      edgeEls.set(edge.id, g);
    }

    for (const node of graph.nodes) {
      const g = svgEl('g', {
        class: 'graph-node',
        'data-node-id': node.id,
        role: 'button',
        tabindex: '0',
        'aria-label': `Node ${node.label ?? node.id}`,
      });

      const circle = svgEl('circle', {
        class: 'node-circle',
        cx: node.x,
        cy: node.y,
        r: NODE_RADIUS,
      });

      const label = svgEl('text', {
        class: 'node-label',
        x: node.x,
        y: node.y,
        'text-anchor': 'middle',
        'dominant-baseline': 'central',
      });
      label.textContent = node.label ?? node.id;

      const badge = svgEl('text', {
        class: 'node-badge',
        x: node.x,
        y: node.y - NODE_RADIUS - 8,
        'text-anchor': 'middle',
        'dominant-baseline': 'auto',
      });

      const subbadge = svgEl('text', {
        class: 'node-subbadge',
        x: node.x,
        y: node.y + NODE_RADIUS + 14,
        'text-anchor': 'middle',
        'dominant-baseline': 'auto',
      });

      g.appendChild(circle);
      g.appendChild(label);
      g.appendChild(badge);
      g.appendChild(subbadge);

      const triggerNode = (ev) => {
        ev.stopPropagation();
        handlers.onNodeClick?.(node.id, ev);
      };
      g.addEventListener('click', triggerNode);
      g.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault();
          triggerNode(ev);
        }
      });

      nodesLayer.appendChild(g);
      nodeEls.set(node.id, g);
    }
  }

  function applyInteractiveState(graph, uiState = {}) {
    currentUiState = uiState;
    const hintNodes = new Set(uiState.hint?.highlightNodes ?? []);
    const hintEdges = new Set(uiState.hint?.highlightEdges ?? []);

    const spPath = uiState.path ?? [];
    const spEdgeIds = graph.type === 'shortest-path' ? resolvePathEdgeIds(graph, spPath) : new Set();
    const spNodeSet = new Set(spPath);
    const spHead = spPath.length > 0 ? spPath[spPath.length - 1] : null;

    const mstSet = new Set(uiState.selectedEdgeIds ?? []);
    const topoRank = new Map();
    if (graph.type === 'topo-sort' && Array.isArray(uiState.order)) {
      uiState.order.forEach((id, idx) => topoRank.set(id, idx + 1));
    }

    const flowState = uiState.flowState ?? null;

    for (const node of graph.nodes) {
      const el = nodeEls.get(node.id);
      if (!el) continue;
      el.classList.remove(...MODE_CLASSES);

      const badge = el.querySelector('.node-badge');
      const subbadge = el.querySelector('.node-subbadge');
      let badgeText = '';
      let subText = '';

      if (graph.type === 'shortest-path') {
        if (node.id === graph.start) {
          el.classList.add('is-start');
          badgeText = 'START';
        } else if (node.id === graph.target) {
          el.classList.add('is-target');
          badgeText = 'TARGET';
        }
        if (spNodeSet.has(node.id)) el.classList.add('is-selected');
        if (node.id === spHead) el.classList.add('is-active');
      } else if (graph.type === 'topo-sort') {
        const rank = topoRank.get(node.id);
        if (rank) badgeText = `#${rank}`;
        if (uiState.selectedNodeId === node.id) el.classList.add('is-selected');
      } else if (graph.type === 'max-flow') {
        if (node.id === graph.source) {
          el.classList.add('is-source');
          badgeText = 'SOURCE';
        } else if (node.id === graph.sink) {
          el.classList.add('is-sink');
          badgeText = 'SINK';
        }
        const ns = flowState?.nodeStates?.[node.id];
        if (ns && node.id !== graph.source && node.id !== graph.sink) {
          if (!ns.balanced) {
            el.classList.add('is-unbalanced');
            subText = `${ns.inFlow}→${ns.outFlow}`;
          } else if (ns.inFlow > 0) {
            el.classList.add('is-balanced');
            subText = `${ns.inFlow}✓`;
          }
        }
      }

      if (hintNodes.has(node.id)) el.classList.add('is-hint');
      if (badge) badge.textContent = badgeText;
      if (subbadge) subbadge.textContent = subText;
    }

    for (const edge of graph.edges) {
      const el = edgeEls.get(edge.id);
      if (!el) continue;
      el.classList.remove(...MODE_CLASSES, 'is-active');

      if (graph.type === 'shortest-path') {
        updateEdgeTagText(el, String(edge.weight ?? ''));
        if (spEdgeIds.has(edge.id)) el.classList.add('is-selected', 'is-accepted');
      } else if (graph.type === 'mst') {
        updateEdgeTagText(el, String(edge.weight ?? ''));
        if (mstSet.has(edge.id)) el.classList.add('is-selected', 'is-accepted');
      } else if (graph.type === 'max-flow') {
        const es = flowState?.edgeStates?.[edge.id];
        const flowVal = es ? es.flow : Number(uiState.flows?.[edge.id] ?? 0);
        const capVal = es ? es.capacity : edge.capacity;
        updateEdgeTagText(el, `${flowVal}/${capVal}`);
        if (es?.overCapacity) {
          el.classList.add('is-overcap');
        } else if (es?.saturated) {
          el.classList.add('is-saturated');
        } else if (flowVal > 0) {
          el.classList.add('is-active');
        }
      }

      if (hintEdges.has(edge.id)) el.classList.add('is-hint');
    }
  }

  function render(graph, uiState = {}) {
    if (!graph) return;
    const isNewGraph = currentGraph !== graph;
    currentGraph = graph;
    if (isNewGraph) {
      buildGraphDom(graph);
    }
    applyInteractiveState(graph, uiState);
  }

  function clearReplayState() {
    for (const el of nodeEls.values()) {
      el.classList.remove(...REPLAY_CLASSES);
    }
    for (const el of edgeEls.values()) {
      el.classList.remove(...REPLAY_CLASSES);
    }
    if (currentGraph) {
      applyInteractiveState(currentGraph, currentUiState);
    }
  }

  function applyReplayState(stepState) {
    if (!currentGraph || !stepState) {
      clearReplayState();
      return;
    }

    for (const el of nodeEls.values()) {
      el.classList.remove(...REPLAY_CLASSES, 'is-selected', 'is-balanced', 'is-unbalanced');
      const sub = el.querySelector('.node-subbadge');
      if (sub) sub.textContent = '';
    }
    for (const el of edgeEls.values()) {
      el.classList.remove(...REPLAY_CLASSES, 'is-selected', 'is-saturated', 'is-overcap');
    }

    const visited = new Set(stepState.visitedNodes ?? []);
    const frontier = new Set(stepState.frontierNodes ?? []);
    const activeNodes = new Set(stepState.activeNodes ?? []);
    if (stepState.activeNode) activeNodes.add(stepState.activeNode);
    const pathNodes = new Set(stepState.path ?? []);

    const activeEdges = new Set(stepState.activeEdges ?? []);
    const acceptedEdges = new Set([
      ...(stepState.acceptedEdges ?? []),
      ...(stepState.selectedEdges ?? []),
    ]);
    const rejectedEdges = new Set(stepState.rejectedEdges ?? []);
    const pathEdges =
      currentGraph.type === 'shortest-path' && Array.isArray(stepState.path) && stepState.path.length > 1
        ? resolvePathEdgeIds(currentGraph, stepState.path)
        : new Set();

    const topoRank = new Map();
    if (Array.isArray(stepState.order)) {
      stepState.order.forEach((id, idx) => topoRank.set(id, idx + 1));
    }

    for (const node of currentGraph.nodes) {
      const el = nodeEls.get(node.id);
      if (!el) continue;

      if (visited.has(node.id)) el.classList.add('is-visited');
      if (frontier.has(node.id)) el.classList.add('is-frontier');
      if (pathNodes.has(node.id)) el.classList.add('is-accepted');
      if (activeNodes.has(node.id)) el.classList.add('is-active');

      const badge = el.querySelector('.node-badge');
      const sub = el.querySelector('.node-subbadge');

      if (currentGraph.type === 'topo-sort' && badge) {
        badge.textContent = topoRank.has(node.id) ? `#${topoRank.get(node.id)}` : '';
      }

      if (stepState.distances && sub && node.id in stepState.distances) {
        const d = stepState.distances[node.id];
        sub.textContent = d === null || d === undefined ? '∞' : `d=${d}`;
      }
    }

    for (const edge of currentGraph.edges) {
      const el = edgeEls.get(edge.id);
      if (!el) continue;

      if (acceptedEdges.has(edge.id) || pathEdges.has(edge.id)) {
        el.classList.add('is-accepted', 'is-path-draw');
      }
      if (activeEdges.has(edge.id)) el.classList.add('is-active');
      if (rejectedEdges.has(edge.id)) el.classList.add('is-rejected');

      if (currentGraph.type === 'max-flow' && stepState.flows) {
        const flow = Number(stepState.flows[edge.id] ?? 0);
        updateEdgeTagText(el, `${flow}/${edge.capacity}`);
        if (flow >= edge.capacity && edge.capacity > 0) {
          el.classList.add('is-saturated');
        } else if (flow > 0) {
          el.classList.add('is-active');
        }
      }
    }
  }

  function shakeEdge(edgeId, ms = 400) {
    const el = edgeEls.get(edgeId);
    if (!el) return;
    if (shakeTimers.has(edgeId)) {
      clearTimeout(shakeTimers.get(edgeId));
    }
    el.classList.remove('is-shaking');
    // Force style reflow so repeated cycle clicks replay the animation cleanly
    void el.getBoundingClientRect();
    el.classList.add('is-shaking');
    const timer = setTimeout(() => {
      el.classList.remove('is-shaking');
      shakeTimers.delete(edgeId);
    }, ms);
    shakeTimers.set(edgeId, timer);
  }

  return {
    svgRoot,
    render,
    getNodeElement: (id) => nodeEls.get(id) ?? null,
    getEdgeElement: (id) => edgeEls.get(id) ?? null,
    applyReplayState,
    clearReplayState,
    shakeEdge,
  };
}
