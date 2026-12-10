import { computeFlowState, computeStars, computeTopoStars } from './rules.js';
import { solvePuzzle } from './solvers.js';

function labelsMap(graph) {
  const m = new Map();
  for (const n of graph.nodes) m.set(n.id, n.label ?? n.id);
  return m;
}

function invalidResult(cost, optimalCost, reason) {
  return {
    valid: false,
    cost,
    optimalCost,
    ratio: 0,
    stars: 0,
    reason,
  };
}

function validateShortestPath(graph, playerInput, optimalCost) {
  const labels = labelsMap(graph);
  const path = Array.isArray(playerInput) ? playerInput : playerInput?.path;
  const edgeIds = Array.isArray(playerInput) ? null : playerInput?.edgeIds ?? null;

  if (!Array.isArray(path) || path.length === 0) {
    return invalidResult(0, optimalCost, 'Path is empty');
  }
  if (path[0] !== graph.start) {
    return invalidResult(
      0,
      optimalCost,
      `Path must start at ${labels.get(graph.start) ?? graph.start}`
    );
  }
  if (path[path.length - 1] !== graph.target) {
    return invalidResult(
      0,
      optimalCost,
      `Path must end at ${labels.get(graph.target) ?? graph.target}`
    );
  }

  const nodeSet = new Set(graph.nodes.map((n) => n.id));
  const seenNodes = new Set();
  for (const id of path) {
    if (!nodeSet.has(id)) {
      return invalidResult(0, optimalCost, `Unknown node "${id}" in path`);
    }
    if (seenNodes.has(id)) {
      return invalidResult(
        0,
        optimalCost,
        `Path revisits node ${labels.get(id) ?? id} (cycle not allowed)`
      );
    }
    seenNodes.add(id);
  }

  if (edgeIds && edgeIds.length !== path.length - 1) {
    return invalidResult(0, optimalCost, 'Provided edgeIds length does not match path');
  }

  const edgeById = new Map(graph.edges.map((e) => [e.id, e]));
  let totalCost = 0;

  for (let i = 0; i < path.length - 1; i++) {
    const u = path[i];
    const v = path[i + 1];
    const matches = (e) =>
      e.directed ? e.from === u && e.to === v : (e.from === u && e.to === v) || (e.to === u && e.from === v);

    let chosenEdge = null;
    if (edgeIds) {
      const candidate = edgeById.get(edgeIds[i]);
      if (!candidate || !matches(candidate)) {
        return invalidResult(
          0,
          optimalCost,
          `Edge "${edgeIds[i]}" does not connect ${labels.get(u)} to ${labels.get(v)}`
        );
      }
      chosenEdge = candidate;
    } else {
      for (const e of graph.edges) {
        if (matches(e) && (!chosenEdge || e.weight < chosenEdge.weight)) {
          chosenEdge = e;
        }
      }
    }

    if (!chosenEdge) {
      return invalidResult(
        0,
        optimalCost,
        `Broken path: no valid edge from ${labels.get(u)} to ${labels.get(v)}`
      );
    }
    totalCost += chosenEdge.weight;
  }

  const ratio =
    optimalCost === 0
      ? totalCost === 0
        ? 1
        : 0
      : totalCost === optimalCost
        ? 1
        : Math.min(1, optimalCost / totalCost);
  const stars = computeStars(true, ratio);
  const reason =
    stars === 3
      ? `Optimal shortest path found with cost ${totalCost}!`
      : `Valid path with cost ${totalCost} (optimal is ${optimalCost}).`;

  return {
    valid: true,
    cost: totalCost,
    optimalCost,
    ratio,
    stars,
    reason,
  };
}

function validateMst(graph, playerInput, optimalCost) {
  const selected = Array.isArray(playerInput)
    ? playerInput
    : playerInput?.selectedEdgeIds ?? playerInput?.edgeIds;

  if (!Array.isArray(selected)) {
    return invalidResult(0, optimalCost, 'MST selection must be an array of edge IDs');
  }

  const edgeById = new Map(graph.edges.map((e) => [e.id, e]));
  const seenEdges = new Set();
  for (const id of selected) {
    if (!edgeById.has(id)) {
      return invalidResult(0, optimalCost, `Unknown edge "${id}" in selection`);
    }
    if (seenEdges.has(id)) {
      return invalidResult(0, optimalCost, `Duplicate edge "${id}" in selection`);
    }
    seenEdges.add(id);
  }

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

  let totalCost = 0;
  for (const id of selected) {
    const edge = edgeById.get(id);
    if (!union(edge.from, edge.to)) {
      return invalidResult(totalCost, optimalCost, 'Selected edges form a cycle');
    }
    totalCost += edge.weight;
  }

  const needed = Math.max(0, graph.nodes.length - 1);
  if (selected.length < needed) {
    return invalidResult(
      totalCost,
      optimalCost,
      `Spanning tree incomplete: selected ${selected.length} of ${needed} required edges`
    );
  }

  const root0 = graph.nodes.length > 0 ? find(graph.nodes[0].id) : null;
  for (const n of graph.nodes) {
    if (find(n.id) !== root0) {
      return invalidResult(totalCost, optimalCost, 'Selected edges do not connect all nodes');
    }
  }

  const ratio =
    optimalCost === 0
      ? totalCost === 0
        ? 1
        : 0
      : totalCost === optimalCost
        ? 1
        : Math.min(1, optimalCost / totalCost);
  const stars = computeStars(true, ratio);
  const reason =
    stars === 3
      ? `Optimal minimum spanning tree found with total weight ${totalCost}!`
      : `Valid spanning tree with weight ${totalCost} (optimal MST is ${optimalCost}).`;

  return {
    valid: true,
    cost: totalCost,
    optimalCost,
    ratio,
    stars,
    reason,
  };
}

/**
 * Count pairs `(i, j)` with `i < j` in `order` whose relative order is reversed
 * compared to the canonical alphabetical Kahn order `optOrder`.
 * @param {string[]} order
 * @param {string[]} optOrder
 * @returns {number}
 */
function countOrderInversions(order, optOrder) {
  const optPos = new Map();
  for (let i = 0; i < optOrder.length; i++) {
    optPos.set(optOrder[i], i);
  }
  let inversions = 0;
  for (let i = 0; i < order.length; i++) {
    const posI = optPos.get(order[i]);
    for (let j = i + 1; j < order.length; j++) {
      if (posI > optPos.get(order[j])) {
        inversions++;
      }
    }
  }
  return inversions;
}

/**
 * Validate a topological ordering against all DAG edges and score optimality
 * relative to Kahn's smallest-ready-label canonical order `optOrder`:
 * `cost = N + inversions(order, optOrder)`, `optimalCost = N`, `ratio = N / cost`.
 */
function validateTopoSort(graph, playerInput, optimalCost, optOrder) {
  const labels = labelsMap(graph);
  const order = Array.isArray(playerInput) ? playerInput : playerInput?.order;

  if (!Array.isArray(order)) {
    return invalidResult(0, optimalCost, 'Topological order must be an array of node IDs');
  }

  const nodeSet = new Set(graph.nodes.map((n) => n.id));
  const pos = new Map();
  for (let i = 0; i < order.length; i++) {
    const id = order[i];
    if (!nodeSet.has(id)) {
      return invalidResult(0, optimalCost, `Unknown node "${id}" in topological order`);
    }
    if (pos.has(id)) {
      return invalidResult(
        0,
        optimalCost,
        `Duplicate node ${labels.get(id) ?? id} in topological order`
      );
    }
    pos.set(id, i);
  }

  if (order.length !== graph.nodes.length) {
    return invalidResult(
      order.length,
      optimalCost,
      `Missing tasks: ordered ${order.length} of ${graph.nodes.length} nodes`
    );
  }

  for (const edge of graph.edges) {
    const uPos = pos.get(edge.from);
    const vPos = pos.get(edge.to);
    if (uPos >= vPos) {
      return invalidResult(
        0,
        optimalCost,
        `Dependency violated: ${labels.get(edge.from)} must appear before ${labels.get(edge.to)}`
      );
    }
  }

  const n = graph.nodes.length;
  const inversions = countOrderInversions(order, optOrder);
  const cost = n + inversions;
  const ratio = n === 0 ? 1 : n / cost;
  const stars = computeTopoStars(n, inversions);
  const reason =
    stars === 3
      ? `Optimal alphabetical topological order across all ${n} tasks (cost ${cost})!`
      : `Valid topological order with ${inversions} priority inversion${inversions === 1 ? '' : 's'} (cost ${cost}, optimal is ${optimalCost}; pick smallest ready label first).`;

  return {
    valid: true,
    cost,
    optimalCost,
    ratio,
    stars,
    reason,
  };
}

function validateMaxFlow(graph, playerInput, optimalCost) {
  const state = computeFlowState(graph, playerInput);

  if (!state.valid) {
    return invalidResult(
      state.totalFlow,
      optimalCost,
      state.violations[0]?.message ?? 'Invalid flow network state'
    );
  }

  if (optimalCost > 0 && state.totalFlow <= 0) {
    return invalidResult(0, optimalCost, 'No positive flow pushed from source to sink');
  }

  const ratio =
    optimalCost === 0
      ? state.totalFlow === 0
        ? 1
        : 0
      : state.totalFlow === optimalCost
        ? 1
        : Math.min(1, state.totalFlow / optimalCost);
  const stars = computeStars(true, ratio);
  const reason =
    stars === 3
      ? `Optimal maximum flow of ${state.totalFlow} achieved!`
      : `Valid flow of ${state.totalFlow} (maximum possible flow is ${optimalCost}).`;

  return {
    valid: true,
    cost: state.totalFlow,
    optimalCost,
    ratio,
    stars,
    reason,
  };
}

/**
 * Validate a player's solution against the optimal solver output and return rating.
 * @param {object} graph
 * @param {*} playerInput
 * @returns {{ valid: boolean, cost: number, optimalCost: number, ratio: number, stars: 0|1|2|3, reason: string }}
 */
export function validateSolution(graph, playerInput) {
  if (!graph || !graph.type || !Array.isArray(graph.nodes) || !Array.isArray(graph.edges)) {
    return invalidResult(0, 0, 'Invalid graph object');
  }

  const solved = solvePuzzle(graph);
  if (!solved.valid) {
    return invalidResult(0, solved.optimalCost, solved.reason ?? 'Puzzle has no valid solution');
  }

  switch (graph.type) {
    case 'shortest-path':
      return validateShortestPath(graph, playerInput, solved.optimalCost);
    case 'mst':
      return validateMst(graph, playerInput, solved.optimalCost);
    case 'topo-sort':
      return validateTopoSort(graph, playerInput, solved.optimalCost, solved.solution.order);
    case 'max-flow':
      return validateMaxFlow(graph, playerInput, solved.optimalCost);
    default:
      return invalidResult(0, 0, `Unsupported puzzle type "${graph.type}"`);
  }
}
