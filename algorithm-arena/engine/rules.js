import { dailySeedForDate, mulberry32, normalizeDailyDate, pick, randInt } from './rng.js';
import { generatePuzzle, PUZZLE_TYPES, SVG_HEIGHT, SVG_WIDTH } from './generators.js';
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

/**
 * Compute 1..3 stars for a valid topological ordering from its priority-inversion count.
 * 3 stars when inversions === 0; 2 stars when 1 <= inversions <= Math.ceil(n / 4);
 * 1 star for any other valid topological order (inversions > Math.ceil(n / 4)).
 * @param {number} n
 * @param {number} inversions
 * @returns {0|1|2|3}
 */
export function computeTopoStars(n, inversions) {
  if (!Number.isFinite(n) || !Number.isFinite(inversions) || inversions < 0) return 0;
  if (inversions === 0) return 3;
  const twoStarMax = Math.ceil(n / 4);
  if (inversions >= 1 && inversions <= twoStarMax) return 2;
  return 1;
}

const MAX_SCHEMA_NODES = 20;
const MIN_SCHEMA_NODES = 2;
const MAX_SCHEMA_EDGES = 120;
const MAX_ID_LENGTH = 32;
const MAX_WEIGHT_OR_CAP = 10000;

function isPlainObject(val) {
  if (!val || typeof val !== 'object' || Array.isArray(val)) return false;
  const proto = Object.getPrototypeOf(val);
  return proto === Object.prototype || proto === null;
}

function schemaFail(error) {
  return { ok: false, graph: null, error };
}

function validateSchemaId(id, kind) {
  if (typeof id !== 'string' || id.trim().length === 0 || id.length > MAX_ID_LENGTH) {
    return `Each ${kind} requires a string "id" of 1 to ${MAX_ID_LENGTH} characters.`;
  }
  return null;
}

function defaultCoord(index, total, axis) {
  const angle = (2 * Math.PI * index) / Math.max(1, total) - Math.PI / 2;
  if (axis === 'x') {
    return Math.round(SVG_WIDTH / 2 + 240 * Math.cos(angle));
  }
  return Math.round(SVG_HEIGHT / 2 + 170 * Math.sin(angle));
}

function validateSchemaNodes(rawNodes) {
  if (!Array.isArray(rawNodes)) {
    return { ok: false, error: 'Puzzle requires a "nodes" array.' };
  }
  if (rawNodes.length < MIN_SCHEMA_NODES || rawNodes.length > MAX_SCHEMA_NODES) {
    return {
      ok: false,
      error: `Puzzle must contain between ${MIN_SCHEMA_NODES} and ${MAX_SCHEMA_NODES} nodes (received ${rawNodes.length}).`,
    };
  }

  const nodes = [];
  const nodeIds = new Set();
  const total = rawNodes.length;

  for (let i = 0; i < total; i++) {
    const rawNode = rawNodes[i];
    if (!isPlainObject(rawNode)) {
      return { ok: false, error: `Node at index ${i} must be a plain object.` };
    }
    const idErr = validateSchemaId(rawNode.id, 'node');
    if (idErr) return { ok: false, error: idErr };
    if (nodeIds.has(rawNode.id)) {
      return { ok: false, error: `Duplicate node id "${rawNode.id}".` };
    }
    nodeIds.add(rawNode.id);

    let label = rawNode.id;
    if (rawNode.label !== undefined) {
      if (typeof rawNode.label !== 'string' || rawNode.label.length > MAX_ID_LENGTH) {
        return {
          ok: false,
          error: `Node "${rawNode.id}" label must be a string of at most ${MAX_ID_LENGTH} characters.`,
        };
      }
      label = rawNode.label;
    }

    const x = rawNode.x === undefined ? defaultCoord(i, total, 'x') : rawNode.x;
    if (typeof x !== 'number' || !Number.isFinite(x) || x < 0 || x > SVG_WIDTH) {
      return {
        ok: false,
        error: `Node "${rawNode.id}" coordinate "x" must be a finite number in [0, ${SVG_WIDTH}].`,
      };
    }

    const y = rawNode.y === undefined ? defaultCoord(i, total, 'y') : rawNode.y;
    if (typeof y !== 'number' || !Number.isFinite(y) || y < 0 || y > SVG_HEIGHT) {
      return {
        ok: false,
        error: `Node "${rawNode.id}" coordinate "y" must be a finite number in [0, ${SVG_HEIGHT}].`,
      };
    }

    nodes.push({ id: rawNode.id, label, x, y });
  }

  return { ok: true, nodes, nodeIds };
}

function validateSchemaEdges(rawEdges, type, nodeIds) {
  if (!Array.isArray(rawEdges)) {
    return { ok: false, error: 'Puzzle requires an "edges" array.' };
  }
  if (rawEdges.length > MAX_SCHEMA_EDGES) {
    return {
      ok: false,
      error: `Puzzle cannot have more than ${MAX_SCHEMA_EDGES} edges (received ${rawEdges.length}).`,
    };
  }

  const edges = [];
  const edgeIds = new Set();
  const seenDirected = new Set();
  const seenUndirected = new Set();
  const isWeighted = type === 'shortest-path' || type === 'mst';
  const isMaxFlow = type === 'max-flow';

  for (let i = 0; i < rawEdges.length; i++) {
    const rawEdge = rawEdges[i];
    if (!isPlainObject(rawEdge)) {
      return { ok: false, error: `Edge at index ${i} must be a plain object.` };
    }
    const idErr = validateSchemaId(rawEdge.id, 'edge');
    if (idErr) return { ok: false, error: idErr };
    if (edgeIds.has(rawEdge.id)) {
      return { ok: false, error: `Duplicate edge id "${rawEdge.id}".` };
    }
    edgeIds.add(rawEdge.id);

    if (typeof rawEdge.from !== 'string' || !nodeIds.has(rawEdge.from)) {
      return {
        ok: false,
        error: `Edge "${rawEdge.id}" has unknown "from" node "${String(rawEdge.from)}".`,
      };
    }
    if (typeof rawEdge.to !== 'string' || !nodeIds.has(rawEdge.to)) {
      return {
        ok: false,
        error: `Edge "${rawEdge.id}" has unknown "to" node "${String(rawEdge.to)}".`,
      };
    }
    if (rawEdge.from === rawEdge.to) {
      return {
        ok: false,
        error: `Edge "${rawEdge.id}" cannot connect node "${rawEdge.from}" to itself.`,
      };
    }

    const directed =
      type === 'mst'
        ? false
        : type === 'topo-sort'
          ? true
          : type === 'max-flow'
            ? rawEdge.directed === undefined
              ? true
              : Boolean(rawEdge.directed)
            : Boolean(rawEdge.directed);

    const u = rawEdge.from;
    const v = rawEdge.to;
    const undirKey = u < v ? `${u}--${v}` : `${v}--${u}`;
    const dirKey = `${u}->${v}`;

    if (directed) {
      if (seenDirected.has(dirKey) || seenUndirected.has(undirKey)) {
        return {
          ok: false,
          error: `Duplicate edge between "${u}" and "${v}".`,
        };
      }
      seenDirected.add(dirKey);
    } else {
      if (
        seenUndirected.has(undirKey) ||
        seenDirected.has(`${u}->${v}`) ||
        seenDirected.has(`${v}->${u}`)
      ) {
        return {
          ok: false,
          error: `Duplicate edge between "${u}" and "${v}".`,
        };
      }
      seenUndirected.add(undirKey);
    }

    let weight = 1;
    if (isWeighted) {
      if (
        typeof rawEdge.weight !== 'number' ||
        !Number.isFinite(rawEdge.weight) ||
        rawEdge.weight < 1 ||
        rawEdge.weight > MAX_WEIGHT_OR_CAP
      ) {
        return {
          ok: false,
          error: `Edge "${rawEdge.id}" requires a finite weight in [1, ${MAX_WEIGHT_OR_CAP}].`,
        };
      }
      weight = rawEdge.weight;
    }

    let capacity = 0;
    if (isMaxFlow) {
      if (
        typeof rawEdge.capacity !== 'number' ||
        !Number.isInteger(rawEdge.capacity) ||
        rawEdge.capacity < 1 ||
        rawEdge.capacity > MAX_WEIGHT_OR_CAP
      ) {
        return {
          ok: false,
          error: `Edge "${rawEdge.id}" requires a finite integer capacity in [1, ${MAX_WEIGHT_OR_CAP}].`,
        };
      }
      capacity = rawEdge.capacity;
    }

    edges.push({
      id: rawEdge.id,
      from: u,
      to: v,
      weight,
      capacity,
      directed,
    });
  }

  return { ok: true, edges };
}

function isReachableGraph(nodes, edges, fromId, toId) {
  const adj = new Map(nodes.map((n) => [n.id, []]));
  for (const e of edges) {
    adj.get(e.from).push(e.to);
    if (!e.directed) adj.get(e.to).push(e.from);
  }
  const visited = new Set([fromId]);
  const queue = [fromId];
  while (queue.length > 0) {
    const u = queue.shift();
    if (u === toId) return true;
    for (const v of adj.get(u) ?? []) {
      if (!visited.has(v)) {
        visited.add(v);
        queue.push(v);
      }
    }
  }
  return false;
}

function isConnectedUndirectedGraph(nodes, edges) {
  if (nodes.length === 0) return false;
  const adj = new Map(nodes.map((n) => [n.id, []]));
  for (const e of edges) {
    adj.get(e.from).push(e.to);
    adj.get(e.to).push(e.from);
  }
  const visited = new Set([nodes[0].id]);
  const queue = [nodes[0].id];
  while (queue.length > 0) {
    const u = queue.shift();
    for (const v of adj.get(u) ?? []) {
      if (!visited.has(v)) {
        visited.add(v);
        queue.push(v);
      }
    }
  }
  return visited.size === nodes.length;
}

function isAcyclicDirectedGraph(nodes, edges) {
  const inDeg = new Map(nodes.map((n) => [n.id, 0]));
  const adj = new Map(nodes.map((n) => [n.id, []]));
  for (const e of edges) {
    adj.get(e.from).push(e.to);
    inDeg.set(e.to, inDeg.get(e.to) + 1);
  }
  const queue = [];
  for (const [id, deg] of inDeg) {
    if (deg === 0) queue.push(id);
  }
  let visitedCount = 0;
  while (queue.length > 0) {
    const u = queue.shift();
    visitedCount++;
    for (const v of adj.get(u) ?? []) {
      const next = inDeg.get(v) - 1;
      inDeg.set(v, next);
      if (next === 0) queue.push(v);
    }
  }
  return visitedCount === nodes.length;
}

/**
 * Strictly validate an untrusted puzzle graph object (e.g., from `?puzzle=` URL JSON).
 * Returns `{ ok, graph, error }` with a friendly message on failure.
 * @param {*} raw
 * @returns {{ ok: boolean, graph: object|null, error: string|null }}
 */
export function validatePuzzleSchema(raw) {
  if (!isPlainObject(raw)) {
    return schemaFail('Puzzle JSON must be a plain non-null object.');
  }
  if (typeof raw.type !== 'string' || !PUZZLE_TYPES.includes(raw.type)) {
    return schemaFail(
      `Puzzle "type" must be one of: ${PUZZLE_TYPES.join(', ')}.`
    );
  }

  const nodeRes = validateSchemaNodes(raw.nodes);
  if (!nodeRes.ok) return schemaFail(nodeRes.error);
  const { nodes, nodeIds } = nodeRes;

  const edgeRes = validateSchemaEdges(raw.edges, raw.type, nodeIds);
  if (!edgeRes.ok) return schemaFail(edgeRes.error);
  const { edges } = edgeRes;

  const graph = {
    type: raw.type,
    width: SVG_WIDTH,
    height: SVG_HEIGHT,
    nodes,
    edges,
  };

  if (typeof raw.title === 'string' && raw.title.trim()) {
    graph.title = raw.title.trim().slice(0, 64);
  }
  if (typeof raw.algorithm === 'string' && raw.algorithm.trim()) {
    graph.algorithm = raw.algorithm.trim().slice(0, 64);
  }
  if (
    typeof raw.difficulty === 'number' &&
    Number.isFinite(raw.difficulty) &&
    raw.difficulty >= 1 &&
    raw.difficulty <= 5
  ) {
    graph.difficulty = Math.round(raw.difficulty);
  }
  if (
    (typeof raw.seed === 'number' && Number.isFinite(raw.seed)) ||
    (typeof raw.seed === 'string' && raw.seed.length > 0 && raw.seed.length <= 64)
  ) {
    graph.seed = raw.seed;
  }

  if (raw.type === 'shortest-path') {
    if (typeof raw.start !== 'string' || !nodeIds.has(raw.start)) {
      return schemaFail('Shortest-path puzzle requires a valid "start" node id.');
    }
    if (typeof raw.target !== 'string' || !nodeIds.has(raw.target)) {
      return schemaFail('Shortest-path puzzle requires a valid "target" node id.');
    }
    if (raw.start === raw.target) {
      return schemaFail('Shortest-path "start" and "target" must be distinct nodes.');
    }
    if (!isReachableGraph(nodes, edges, raw.start, raw.target)) {
      return schemaFail('Shortest-path "target" node is not reachable from "start".');
    }
    graph.start = raw.start;
    graph.target = raw.target;
  } else if (raw.type === 'max-flow') {
    if (typeof raw.source !== 'string' || !nodeIds.has(raw.source)) {
      return schemaFail('Max-flow puzzle requires a valid "source" node id.');
    }
    if (typeof raw.sink !== 'string' || !nodeIds.has(raw.sink)) {
      return schemaFail('Max-flow puzzle requires a valid "sink" node id.');
    }
    if (raw.source === raw.sink) {
      return schemaFail('Max-flow "source" and "sink" must be distinct nodes.');
    }
    if (!isReachableGraph(nodes, edges, raw.source, raw.sink)) {
      return schemaFail('Max-flow "sink" node is not reachable from "source".');
    }
    graph.source = raw.source;
    graph.sink = raw.sink;
  } else if (raw.type === 'mst') {
    if (!isConnectedUndirectedGraph(nodes, edges)) {
      return schemaFail('MST puzzle graph must connect all nodes.');
    }
  } else if (raw.type === 'topo-sort') {
    if (!isAcyclicDirectedGraph(nodes, edges)) {
      return schemaFail('Task ordering puzzle contains a dependency cycle; graph must be acyclic.');
    }
  }

  return { ok: true, graph, error: null };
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
