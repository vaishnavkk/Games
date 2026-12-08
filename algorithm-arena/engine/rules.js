import { dailySeedForDate, mulberry32, normalizeDailyDate, pick, randInt } from './rng.js';
import { generatePuzzle, PUZZLE_TYPES } from './generators.js';
import { solvePuzzle } from './solvers.js';

function labelsMap(graph) {
  const m = new Map();
  for (const n of graph.nodes) m.set(n.id, n.label ?? n.id);
  return m;
}

/**
 * Determine whether walking from the end of `path` to `nextNodeId` is legal.
 * Simple paths only: revisiting an already-visited node or walking past target returns false.
 * @param {object} graph
 * @param {string[]} path
 * @param {string} nextNodeId
 * @returns {boolean}
 */
export function canWalkEdge(graph, path, nextNodeId) {
  if (!graph || !Array.isArray(graph.edges) || !nextNodeId) return false;
  const nodeExists = graph.nodes?.some((n) => n.id === nextNodeId);
  if (!nodeExists) return false;

  const curPath = Array.isArray(path) ? path : [];
  if (curPath.length === 0) {
    return nextNodeId === graph.start;
  }

  const last = curPath[curPath.length - 1];
  if (last === graph.target) return false;
  if (curPath.includes(nextNodeId)) return false;

  return graph.edges.some((e) => {
    if (e.directed) {
      return e.from === last && e.to === nextNodeId;
    }
    return (
      (e.from === last && e.to === nextNodeId) ||
      (e.to === last && e.from === nextNodeId)
    );
  });
}

/**
 * Check whether adding `candidateEdgeId` to `selectedEdgeIds` would create a cycle.
 * @param {object} graph
 * @param {string[]} selectedEdgeIds
 * @param {string} candidateEdgeId
 * @returns {boolean}
 */
export function wouldCreateCycle(graph, selectedEdgeIds, candidateEdgeId) {
  if (!graph || !Array.isArray(graph.nodes) || !Array.isArray(graph.edges)) {
    return false;
  }
  const edgeMap = new Map(graph.edges.map((e) => [e.id, e]));
  const cand = edgeMap.get(candidateEdgeId);
  if (!cand) return false;
  if (cand.from === cand.to) return true;

  const parent = new Map();
  for (const n of graph.nodes) parent.set(n.id, n.id);

  const find = (x) => {
    while (parent.get(x) !== x) {
      parent.set(x, parent.get(parent.get(x)));
      x = parent.get(x);
    }
    return x;
  };

  const union = (a, b) => {
    const ra = find(a);
    const rb = find(b);
    if (ra === rb) return false;
    parent.set(ra, rb);
    return true;
  };

  for (const id of selectedEdgeIds ?? []) {
    if (id === candidateEdgeId) continue;
    const e = edgeMap.get(id);
    if (e) union(e.from, e.to);
  }

  return find(cand.from) === find(cand.to);
}

/**
 * Normalize player flow input into a plain `{ [edgeId]: number }` map.
 */
export function normalizeFlowsInput(graph, flowsInput) {
  const raw =
    flowsInput instanceof Map
      ? Object.fromEntries(flowsInput.entries())
      : flowsInput && typeof flowsInput === 'object' && 'flows' in flowsInput && flowsInput.flows && typeof flowsInput.flows === 'object'
        ? flowsInput.flows
        : flowsInput ?? {};

  const result = {};
  for (const edge of graph.edges) {
    const val = raw[edge.id];
    result[edge.id] = val === undefined || val === null ? 0 : Number(val);
  }
  return { normalized: result, raw };
}

/**
 * Compute per-edge saturation, per-node flow conservation, total flow, and violations.
 * @param {object} graph
 * @param {Record<string, number>|Map<string, number>|{flows: Record<string, number>}} flows
 */
export function computeFlowState(graph, flows) {
  if (!graph || !Array.isArray(graph.nodes) || !Array.isArray(graph.edges)) {
    throw new Error('computeFlowState: invalid graph');
  }
  const labels = labelsMap(graph);
  const { normalized, raw } = normalizeFlowsInput(graph, flows);
  const edgeIds = new Set(graph.edges.map((e) => e.id));

  const nodeStates = {};
  for (const node of graph.nodes) {
    nodeStates[node.id] = {
      id: node.id,
      inFlow: 0,
      outFlow: 0,
      netFlow: 0,
      balanced: true,
    };
  }

  const edgeStates = {};
  const violations = [];

  for (const key of Object.keys(raw)) {
    if (!edgeIds.has(key)) {
      violations.push({ kind: 'unknown-edge', id: key, message: `Unknown edge "${key}" in flow input` });
    }
  }

  for (const edge of graph.edges) {
    const flow = normalized[edge.id];
    const cap = Number(edge.capacity) || 0;
    const invalidNum = !Number.isFinite(flow);
    const negative = !invalidNum && flow < 0;
    const overCapacity = invalidNum || negative || flow > cap;
    const saturated = !overCapacity && cap > 0 && flow === cap;

    edgeStates[edge.id] = {
      id: edge.id,
      flow: invalidNum ? 0 : flow,
      capacity: cap,
      overCapacity,
      saturated,
      utilization: cap > 0 && !invalidNum ? Math.max(0, flow / cap) : 0,
    };

    if (invalidNum) {
      violations.push({
        kind: 'invalid-flow',
        id: edge.id,
        message: `Edge ${labels.get(edge.from)} → ${labels.get(edge.to)} has non-numeric flow`,
      });
      continue;
    }
    if (negative) {
      violations.push({
        kind: 'negative-flow',
        id: edge.id,
        message: `Edge ${labels.get(edge.from)} → ${labels.get(edge.to)} cannot have negative flow (${flow})`,
      });
    } else if (flow > cap) {
      violations.push({
        kind: 'over-capacity',
        id: edge.id,
        message: `Edge ${labels.get(edge.from)} → ${labels.get(edge.to)} flow (${flow}) exceeds capacity (${cap})`,
      });
    }

    if (nodeStates[edge.from]) nodeStates[edge.from].outFlow += flow;
    if (nodeStates[edge.to]) nodeStates[edge.to].inFlow += flow;
  }

  for (const node of graph.nodes) {
    const ns = nodeStates[node.id];
    ns.netFlow = ns.inFlow - ns.outFlow;
    if (node.id !== graph.source && node.id !== graph.sink) {
      ns.balanced = Math.abs(ns.inFlow - ns.outFlow) < 1e-9;
      if (!ns.balanced) {
        violations.push({
          kind: 'unbalanced-node',
          id: node.id,
          message: `Node ${labels.get(node.id)} is unbalanced: in (${ns.inFlow}) ≠ out (${ns.outFlow})`,
        });
      }
    }
  }

  const srcState = nodeStates[graph.source] ?? { outFlow: 0, inFlow: 0 };
  const snkState = nodeStates[graph.sink] ?? { inFlow: 0, outFlow: 0 };
  const sourceOutFlow = srcState.outFlow - srcState.inFlow;
  const sinkInFlow = snkState.inFlow - snkState.outFlow;

  if (sourceOutFlow < 0 || Math.abs(sourceOutFlow - sinkInFlow) > 1e-9) {
    violations.push({
      kind: 'flow-mismatch',
      id: graph.sink,
      message: `Source net outflow (${sourceOutFlow}) does not match sink net inflow (${sinkInFlow})`,
    });
  }

  return {
    valid: violations.length === 0,
    totalFlow: sourceOutFlow,
    sourceOutFlow,
    sinkInFlow,
    nodeStates,
    edgeStates,
    violations,
  };
}

/**
 * Compute 0..3 stars from validity and optimality ratio.
 * @param {boolean} valid
 * @param {number} ratio
 * @returns {0|1|2|3}
 */
export function computeStars(valid, ratio) {
  if (!valid) return 0;
  if (ratio >= 1) return 3;
  if (ratio >= 0.9) return 2;
  return 1;
}

function getShortestPathHint(graph, playerInput, solved) {
  const labels = labelsMap(graph);
  const path = Array.isArray(playerInput) ? playerInput : playerInput?.path ?? [];
  const optPath = solved.solution.path;
  const optEdges = solved.solution.edgeIds;

  if (path.length === 0) {
    return {
      caption: `Begin at start node ${labels.get(graph.start) ?? graph.start}.`,
      highlightNodes: [graph.start],
      highlightEdges: [],
      suggestion: { nextNodeId: graph.start },
    };
  }

  const tail = path[path.length - 1];
  if (tail === graph.target) {
    return {
      caption: `You reached ${labels.get(graph.target)}. Optimal cost is ${solved.optimalCost}.`,
      highlightNodes: optPath.slice(),
      highlightEdges: optEdges.slice(),
      suggestion: { path: optPath },
    };
  }

  // Dijkstra from `tail` avoiding already-visited prefix nodes (except tail)
  const blocked = new Set(path.slice(0, -1));
  const adj = new Map(graph.nodes.map((n) => [n.id, []]));
  for (const e of graph.edges) {
    adj.get(e.from)?.push({ to: e.to, edge: e });
    if (!e.directed) adj.get(e.to)?.push({ to: e.from, edge: e });
  }

  const dist = new Map(graph.nodes.map((n) => [n.id, Infinity]));
  const prevNode = new Map();
  const prevEdge = new Map();
  const visited = new Set();
  dist.set(tail, 0);

  while (true) {
    let u = null;
    let best = Infinity;
    for (const n of graph.nodes) {
      if (visited.has(n.id) || blocked.has(n.id)) continue;
      const d = dist.get(n.id);
      if (d < best) {
        best = d;
        u = n.id;
      }
    }
    if (!u || !Number.isFinite(best)) break;
    visited.add(u);
    if (u === graph.target) break;
    for (const { to, edge } of adj.get(u) ?? []) {
      if (blocked.has(to) || visited.has(to)) continue;
      if (best + edge.weight < dist.get(to)) {
        dist.set(to, best + edge.weight);
        prevNode.set(to, u);
        prevEdge.set(to, edge.id);
      }
    }
  }

  if (Number.isFinite(dist.get(graph.target))) {
    let cur = graph.target;
    let nextNode = null;
    let nextEdge = null;
    while (cur !== tail) {
      const p = prevNode.get(cur);
      if (p === tail) {
        nextNode = cur;
        nextEdge = prevEdge.get(cur);
        break;
      }
      cur = p;
    }
    if (nextNode) {
      return {
        caption: `From ${labels.get(tail)}, step to ${labels.get(nextNode)} along the shortest continuation.`,
        highlightNodes: [tail, nextNode],
        highlightEdges: nextEdge ? [nextEdge] : [],
        suggestion: { nextNodeId: nextNode, edgeId: nextEdge },
      };
    }
  }

  // Fallback: suggest first optimal move from start
  return {
    caption: `Current branch cannot reach ${labels.get(graph.target)}; step back and follow ${labels.get(optPath[0])} → ${labels.get(optPath[1])}.`,
    highlightNodes: optPath.slice(0, 2),
    highlightEdges: optEdges.slice(0, 1),
    suggestion: { stepBack: true, optimalNext: optPath[1] },
  };
}

function getMstHint(graph, playerInput, solved) {
  const labels = labelsMap(graph);
  const selected = Array.isArray(playerInput)
    ? playerInput
    : playerInput?.selectedEdgeIds ?? playerInput?.edgeIds ?? [];
  const selectedSet = new Set(selected);
  const optSet = new Set(solved.solution.selectedEdgeIds);

  // Check for cycle or suboptimal extra edge in current selection
  const edgeMap = new Map(graph.edges.map((e) => [e.id, e]));
  const sortedCandidates = graph.edges
    .filter((e) => !selectedSet.has(e.id))
    .sort((a, b) => {
      const aOpt = optSet.has(a.id) ? 0 : 1;
      const bOpt = optSet.has(b.id) ? 0 : 1;
      return a.weight - b.weight || aOpt - bOpt || a.id.localeCompare(b.id);
    });

  for (const edge of sortedCandidates) {
    if (!wouldCreateCycle(graph, selected, edge.id)) {
      return {
        caption: `Add cheapest safe edge ${labels.get(edge.from)}—${labels.get(edge.to)} (weight ${edge.weight}) without forming a cycle.`,
        highlightNodes: [edge.from, edge.to],
        highlightEdges: [edge.id],
        suggestion: { edgeId: edge.id },
      };
    }
  }

  // If user selected a non-MST edge that blocks optimal tree, point it out
  const extraNonOpt = selected.find((id) => !optSet.has(id));
  if (extraNonOpt) {
    const e = edgeMap.get(extraNonOpt);
    if (e) {
      return {
        caption: `Edge ${labels.get(e.from)}—${labels.get(e.to)} (weight ${e.weight}) is heavier than an alternative cut edge; try removing it.`,
        highlightNodes: [e.from, e.to],
        highlightEdges: [e.id],
        suggestion: { removeEdgeId: e.id },
      };
    }
  }

  return {
    caption: `Your spanning tree already connects all nodes at weight ${solved.optimalCost}.`,
    highlightNodes: [],
    highlightEdges: selected.slice(),
    suggestion: {},
  };
}

function getTopoHint(graph, playerInput, solved) {
  const labels = labelsMap(graph);
  const order = Array.isArray(playerInput) ? playerInput : playerInput?.order ?? [];
  const optOrder = solved.solution.order;
  const pos = new Map();
  order.forEach((id, idx) => pos.set(id, idx));

  // Find first violated dependency edge in current ordering
  for (const edge of graph.edges) {
    const pU = pos.get(edge.from);
    const pV = pos.get(edge.to);
    if (pU !== undefined && pV !== undefined && pU > pV) {
      return {
        caption: `Dependency conflict: ${labels.get(edge.from)} → ${labels.get(edge.to)} requires ${labels.get(edge.from)} before ${labels.get(edge.to)}.`,
        highlightNodes: [edge.from, edge.to],
        highlightEdges: [edge.id],
        suggestion: { moveNodeId: edge.from, beforeNodeId: edge.to },
      };
    }
  }

  // Otherwise suggest next unplaced node whose prerequisites are satisfied (alphabetical priority)
  const placedSet = new Set(order);
  const prereqs = new Map(graph.nodes.map((n) => [n.id, []]));
  for (const e of graph.edges) prereqs.get(e.to)?.push(e.from);

  for (const candidate of optOrder) {
    if (placedSet.has(candidate)) continue;
    const ready = (prereqs.get(candidate) ?? []).every((p) => placedSet.has(p));
    if (ready) {
      return {
        caption: `Task ${labels.get(candidate)} is the smallest-label ready task with all prerequisites met—place it next (break ties alphabetically: A before B).`,
        highlightNodes: [candidate],
        highlightEdges: [],
        suggestion: { nextNodeId: candidate },
      };
    }
  }

  // All tasks placed and dependencies met: check alphabetical ready-tie priority against optOrder
  if (order.length === optOrder.length) {
    for (let i = 0; i < optOrder.length; i++) {
      if (order[i] !== optOrder[i]) {
        const optNode = optOrder[i];
        const curNode = order[i];
        return {
          caption: `All dependencies are met, but break ready ties alphabetically (A before B) for 3★: move ${labels.get(optNode)} before ${labels.get(curNode)}.`,
          highlightNodes: [optNode, curNode],
          highlightEdges: [],
          suggestion: { moveNodeId: optNode, beforeNodeId: curNode },
        };
      }
    }
  }

  return {
    caption: `Optimal alphabetical topological order achieved! Ready to submit for 3★.`,
    highlightNodes: [],
    highlightEdges: [],
    suggestion: {},
  };
}

function getMaxFlowHint(graph, playerInput, solved) {
  const labels = labelsMap(graph);
  const state = computeFlowState(graph, playerInput);

  if (state.violations.length > 0) {
    const v = state.violations[0];
    return {
      caption: v.message,
      highlightNodes: v.kind === 'unbalanced-node' ? [v.id] : [],
      highlightEdges: v.kind !== 'unbalanced-node' && v.kind !== 'flow-mismatch' ? [v.id] : [],
      suggestion: { fixViolation: v },
    };
  }

  if (state.totalFlow >= solved.optimalCost) {
    return {
      caption: `Maximum flow of ${solved.optimalCost} achieved! Ready to submit.`,
      highlightNodes: [graph.source, graph.sink],
      highlightEdges: [],
      suggestion: {},
    };
  }

  // Find an augmenting path in residual graph of current flows
  const adj = new Map(graph.nodes.map((n) => [n.id, []]));
  for (const e of graph.edges) {
    const cur = state.edgeStates[e.id]?.flow ?? 0;
    const rem = (Number(e.capacity) || 0) - cur;
    if (rem > 0) {
      adj.get(e.from)?.push({ to: e.to, edgeId: e.id, rem, dir: 1 });
    }
    if (cur > 0) {
      adj.get(e.to)?.push({ to: e.from, edgeId: e.id, rem: cur, dir: -1 });
    }
  }

  const visited = new Set([graph.source]);
  const parent = new Map();
  const q = [graph.source];
  while (q.length > 0 && !visited.has(graph.sink)) {
    const u = q.shift();
    for (const arc of adj.get(u) ?? []) {
      if (!visited.has(arc.to)) {
        visited.add(arc.to);
        parent.set(arc.to, { from: u, ...arc });
        q.push(arc.to);
        if (arc.to === graph.sink) break;
      }
    }
  }

  if (visited.has(graph.sink)) {
    const pathNodes = [graph.sink];
    const pathEdges = [];
    let bottleneck = Infinity;
    let cur = graph.sink;
    while (cur !== graph.source) {
      const step = parent.get(cur);
      pathEdges.push(step.edgeId);
      if (step.rem < bottleneck) bottleneck = step.rem;
      cur = step.from;
      pathNodes.push(cur);
    }
    pathNodes.reverse();
    pathEdges.reverse();
    const pathStr = pathNodes.map((id) => labels.get(id) ?? id).join(' → ');
    return {
      caption: `Push +${bottleneck} more flow along augmenting path ${pathStr}.`,
      highlightNodes: pathNodes,
      highlightEdges: pathEdges,
      suggestion: { pathNodes, pathEdges, delta: bottleneck },
    };
  }

  return {
    caption: `Increase flow along pipes leaving ${labels.get(graph.source)} toward ${labels.get(graph.sink)} (target max flow: ${solved.optimalCost}).`,
    highlightNodes: [graph.source, graph.sink],
    highlightEdges: [],
    suggestion: {},
  };
}

/**
 * Return an actionable hint based on the current puzzle and player state.
 * @param {object} graph
 * @param {*} playerInput
 * @returns {{ caption: string, highlightNodes: string[], highlightEdges: string[], suggestion: object }}
 */
export function getHint(graph, playerInput) {
  if (!graph || !graph.type) {
    throw new Error('getHint: invalid graph');
  }
  const solved = solvePuzzle(graph);
  switch (graph.type) {
    case 'shortest-path':
      return getShortestPathHint(graph, playerInput, solved);
    case 'mst':
      return getMstHint(graph, playerInput, solved);
    case 'topo-sort':
      return getTopoHint(graph, playerInput, solved);
    case 'max-flow':
      return getMaxFlowHint(graph, playerInput, solved);
    default:
      throw new Error(`getHint: unknown type "${graph.type}"`);
  }
}

const WORLD_SPECS = [
  {
    id: 'world-shortest-path',
    type: 'shortest-path',
    title: "Pathfinder's Ridge",
    algorithm: "Dijkstra's Algorithm",
    subtitle: 'Find the minimum-weight route from Start to Target',
    levelNames: [
      'Trailhead Crossing',
      'Forked Canyon',
      'Switchback Pass',
      'Greedy Trap Valley',
      'Summit Relay',
    ],
  },
  {
    id: 'world-mst',
    type: 'mst',
    title: 'Spanning Archipelago',
    algorithm: "Kruskal's Algorithm",
    subtitle: 'Connect every island at minimum total cable cost without cycles',
    levelNames: [
      'First Causeway',
      'Tidal Reefs',
      'Cycle Breaker',
      'Outer Atolls',
      'Grand Grid',
    ],
  },
  {
    id: 'world-topo-sort',
    type: 'topo-sort',
    title: 'Dependency Citadel',
    algorithm: "Kahn's Algorithm",
    subtitle: 'Order every task so every prerequisite finishes first; break ready ties alphabetically (A before B)',
    levelNames: [
      'Boot Sequence',
      'Parallel Pipelines',
      'Diamond DAG',
      'Build Matrix',
      'Master Scheduler',
    ],
  },
  {
    id: 'world-max-flow',
    type: 'max-flow',
    title: 'Conduit Basin',
    algorithm: 'Edmonds-Karp Max Flow',
    subtitle: 'Route maximum flow from Source to Sink respecting capacity & conservation',
    levelNames: [
      'Twin Aqueducts',
      'Bottleneck Valve',
      'Cross-Feed Junction',
      'Residual Surge',
      'Hydro Citadel',
    ],
  },
];

/**
 * Return the 4 Worlds x 5 Levels campaign structure (20 levels total).
 */
export function getWorlds() {
  return WORLD_SPECS.map((w, wIdx) => ({
    id: w.id,
    worldNumber: wIdx + 1,
    type: w.type,
    title: w.title,
    algorithm: w.algorithm,
    subtitle: w.subtitle,
    levels: w.levelNames.map((lvlTitle, lIdx) => {
      const difficulty = lIdx + 1;
      const seed = 1000 + wIdx * 100 + difficulty * 17;
      return {
        id: `${w.id}-l${difficulty}`,
        worldId: w.id,
        levelNumber: difficulty,
        title: lvlTitle,
        type: w.type,
        difficulty,
        seed,
      };
    }),
  }));
}

/**
 * Return the deterministic Daily Challenge for a calendar date.
 * When `dateStr` is a `Date` object or omitted/empty, uses the caller's LOCAL
 * calendar date via `formatLocalDate` (not UTC `toISOString()`).
 * Explicit `YYYY-MM-DD` strings are used directly after trimming.
 * @param {string|Date} [dateStr]
 */
export function getDailyChallenge(dateStr) {
  const normalizedDate = normalizeDailyDate(dateStr);

  const seed = dailySeedForDate(normalizedDate);
  const rng = mulberry32(seed);
  const type = pick(rng, PUZZLE_TYPES);
  const difficulty = randInt(rng, 1, 5);
  const graph = generatePuzzle(type, seed, difficulty);
  const worldSpec = WORLD_SPECS.find((w) => w.type === type);

  return {
    date: normalizedDate,
    seed,
    type,
    difficulty,
    title: `Daily ${worldSpec?.title ?? type} (${normalizedDate})`,
    algorithm: worldSpec?.algorithm ?? type,
    graph,
  };
}
