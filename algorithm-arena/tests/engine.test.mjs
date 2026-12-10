import test from 'node:test';
import assert from 'node:assert/strict';

import {
  PUZZLE_TYPES,
  SVG_WIDTH,
  SVG_HEIGHT,
  mulberry32,
  hashSeed,
  formatLocalDate,
  dailySeedForDate,
  randInt,
  pick,
  shuffle,
  generatePuzzle,
  solvePuzzle,
  validateSolution,
  canWalkEdge,
  wouldCreateCycle,
  computeFlowState,
  computeStars,
  computeTopoStars,
  validatePuzzleSchema,
  getHint,
  getWorlds,
  getDailyChallenge,
} from '../engine/index.js';

// ---------------------------------------------------------------------------
// Independent brute-force reference helpers (5..7 node verification)
// ---------------------------------------------------------------------------

function bruteForceShortestPath(graph) {
  const adj = new Map(graph.nodes.map((n) => [n.id, []]));
  for (const e of graph.edges) {
    adj.get(e.from).push({ to: e.to, weight: e.weight });
    if (!e.directed) {
      adj.get(e.to).push({ to: e.from, weight: e.weight });
    }
  }

  let best = Infinity;
  const visited = new Set([graph.start]);

  function dfs(u, cost) {
    if (cost >= best) return;
    if (u === graph.target) {
      best = cost;
      return;
    }
    for (const { to, weight } of adj.get(u)) {
      if (!visited.has(to)) {
        visited.add(to);
        dfs(to, cost + weight);
        visited.delete(to);
      }
    }
  }

  dfs(graph.start, 0);
  return best;
}

function bruteForceMstCost(graph) {
  const n = graph.nodes.length;
  const needed = n - 1;
  const nodeIndex = new Map(graph.nodes.map((node, i) => [node.id, i]));
  const edges = graph.edges.map((e) => ({
    u: nodeIndex.get(e.from),
    v: nodeIndex.get(e.to),
    w: e.weight,
  }));

  let best = Infinity;
  const parent = new Int32Array(n);

  function isConnectedAndAcyclic(chosen) {
    for (let i = 0; i < n; i++) parent[i] = i;
    const find = (x) => {
      while (parent[x] !== x) {
        parent[x] = parent[parent[x]];
        x = parent[x];
      }
      return x;
    };
    for (const e of chosen) {
      const ru = find(e.u);
      const rv = find(e.v);
      if (ru === rv) return false;
      parent[ru] = rv;
    }
    const root = find(0);
    for (let i = 1; i < n; i++) {
      if (find(i) !== root) return false;
    }
    return true;
  }

  const chosen = [];
  function backtrack(idx, sum) {
    if (sum >= best) return;
    if (chosen.length === needed) {
      if (isConnectedAndAcyclic(chosen)) {
        best = sum;
      }
      return;
    }
    if (edges.length - idx < needed - chosen.length) return;

    chosen.push(edges[idx]);
    backtrack(idx + 1, sum + edges[idx].w);
    chosen.pop();

    backtrack(idx + 1, sum);
  }

  backtrack(0, 0);
  return best;
}

function bruteForceHasValidTopoOrder(graph) {
  const n = graph.nodes.length;
  const ids = graph.nodes.map((node) => node.id);
  const pos = new Map();
  const used = new Array(n).fill(false);
  const prereqs = new Map(ids.map((id) => [id, []]));
  for (const e of graph.edges) {
    prereqs.get(e.to).push(e.from);
  }

  const order = [];
  function search() {
    if (order.length === n) return true;
    for (let i = 0; i < n; i++) {
      if (used[i]) continue;
      const id = ids[i];
      const ok = prereqs.get(id).every((p) => pos.has(p));
      if (!ok) continue;
      used[i] = true;
      pos.set(id, order.length);
      order.push(id);
      if (search()) return true;
      order.pop();
      pos.delete(id);
      used[i] = false;
    }
    return false;
  }
  return search();
}

function isValidTopoOrder(graph, order) {
  if (!Array.isArray(order) || order.length !== graph.nodes.length) return false;
  const pos = new Map();
  for (let i = 0; i < order.length; i++) {
    if (pos.has(order[i])) return false;
    pos.set(order[i], i);
  }
  for (const node of graph.nodes) {
    if (!pos.has(node.id)) return false;
  }
  for (const e of graph.edges) {
    if (pos.get(e.from) >= pos.get(e.to)) return false;
  }
  return true;
}

/**
 * Independent Max-Flow reference via Max-Flow Min-Cut Theorem:
 * enumerates all 2^(n-2) s-t cuts on small graphs.
 */
function bruteForceMinCut(graph) {
  const internal = graph.nodes
    .map((n) => n.id)
    .filter((id) => id !== graph.source && id !== graph.sink);
  const k = internal.length;
  const totalMasks = 1 << k;
  let minCut = Infinity;

  for (let mask = 0; mask < totalMasks; mask++) {
    const inS = new Set([graph.source]);
    for (let bit = 0; bit < k; bit++) {
      if (mask & (1 << bit)) inS.add(internal[bit]);
    }
    let cutCap = 0;
    for (const e of graph.edges) {
      const uIn = inS.has(e.from);
      const vIn = inS.has(e.to);
      if (e.directed) {
        if (uIn && !vIn) cutCap += e.capacity;
      } else if (uIn !== vIn) {
        cutCap += e.capacity;
      }
    }
    if (cutCap < minCut) minCut = cutCap;
  }
  return minCut;
}

function isConnectedUndirected(graph) {
  if (graph.nodes.length === 0) return true;
  const adj = new Map(graph.nodes.map((n) => [n.id, []]));
  for (const e of graph.edges) {
    adj.get(e.from).push(e.to);
    adj.get(e.to).push(e.from);
  }
  const seen = new Set([graph.nodes[0].id]);
  const q = [graph.nodes[0].id];
  while (q.length > 0) {
    const u = q.shift();
    for (const v of adj.get(u)) {
      if (!seen.has(v)) {
        seen.add(v);
        q.push(v);
      }
    }
  }
  return seen.size === graph.nodes.length;
}

function isDirectedAcyclic(graph) {
  const inDeg = new Map(graph.nodes.map((n) => [n.id, 0]));
  const adj = new Map(graph.nodes.map((n) => [n.id, []]));
  for (const e of graph.edges) {
    adj.get(e.from).push(e.to);
    inDeg.set(e.to, inDeg.get(e.to) + 1);
  }
  const q = [];
  for (const [id, d] of inDeg) {
    if (d === 0) q.push(id);
  }
  let count = 0;
  while (q.length > 0) {
    const u = q.shift();
    count++;
    for (const v of adj.get(u)) {
      const nd = inDeg.get(v) - 1;
      inDeg.set(v, nd);
      if (nd === 0) q.push(v);
    }
  }
  return count === graph.nodes.length;
}

function isReachable(graph, fromId, toId) {
  const adj = new Map(graph.nodes.map((n) => [n.id, []]));
  for (const e of graph.edges) {
    adj.get(e.from).push(e.to);
    if (!e.directed) adj.get(e.to).push(e.from);
  }
  const seen = new Set([fromId]);
  const q = [fromId];
  while (q.length > 0) {
    const u = q.shift();
    if (u === toId) return true;
    for (const v of adj.get(u)) {
      if (!seen.has(v)) {
        seen.add(v);
        q.push(v);
      }
    }
  }
  return false;
}

function chiSquared(counts, expected) {
  let sum = 0;
  for (const c of counts) {
    const diff = c - expected;
    sum += (diff * diff) / expected;
  }
  return sum;
}

// ---------------------------------------------------------------------------
// 1. Structural validity across >200 seeds per puzzle type (220 x 4 = 880)
// ---------------------------------------------------------------------------

test('1. Pure JS environment & structural validity over 220 seeds per puzzle type (880 puzzles)', () => {
  assert.equal(typeof globalThis.window, 'undefined');
  assert.equal(typeof globalThis.document, 'undefined');
  assert.equal(typeof globalThis.localStorage, 'undefined');
  assert.deepEqual(PUZZLE_TYPES, ['shortest-path', 'mst', 'topo-sort', 'max-flow']);

  const SEEDS_PER_TYPE = 220;

  for (const type of PUZZLE_TYPES) {
    for (let i = 0; i < SEEDS_PER_TYPE; i++) {
      const difficulty = (i % 5) + 1;
      const seed = i % 2 === 0 ? 10000 + i * 37 : `seed-${type}-${i}`;
      const graph = generatePuzzle(type, seed, difficulty);

      assert.equal(graph.type, type);
      assert.equal(graph.difficulty, difficulty);
      assert.equal(graph.width, SVG_WIDTH);
      assert.equal(graph.height, SVG_HEIGHT);
      assert.ok(
        graph.nodes.length >= 5 && graph.nodes.length <= 14,
        `${type} seed=${seed} node count ${graph.nodes.length} out of [5..14]`
      );

      // Unique node IDs, valid SVG coordinates, non-overlapping placement
      const nodeIds = new Set();
      for (let a = 0; a < graph.nodes.length; a++) {
        const node = graph.nodes[a];
        assert.ok(typeof node.id === 'string' && node.id.length > 0);
        assert.ok(!nodeIds.has(node.id), `Duplicate node id ${node.id}`);
        nodeIds.add(node.id);
        assert.ok(node.x >= 0 && node.x <= SVG_WIDTH, `Node x=${node.x} out of SVG bounds`);
        assert.ok(node.y >= 0 && node.y <= SVG_HEIGHT, `Node y=${node.y} out of SVG bounds`);

        for (let b = a + 1; b < graph.nodes.length; b++) {
          const other = graph.nodes[b];
          const d = Math.hypot(node.x - other.x, node.y - other.y);
          assert.ok(
            d >= 36,
            `${type} seed=${seed} nodes ${node.id} & ${other.id} overlap/too close (d=${d.toFixed(1)})`
          );
        }
      }

      // Unique edge IDs, valid endpoints, no self-loops, valid weights/capacities
      const edgeIds = new Set();
      for (const edge of graph.edges) {
        assert.ok(typeof edge.id === 'string' && !edgeIds.has(edge.id));
        edgeIds.add(edge.id);
        assert.ok(nodeIds.has(edge.from), `Missing edge.from ${edge.from}`);
        assert.ok(nodeIds.has(edge.to), `Missing edge.to ${edge.to}`);
        assert.notEqual(edge.from, edge.to, 'Self-loop generated');
        assert.ok(Number.isFinite(edge.weight) && edge.weight >= 1);
      }

      // Type-specific structural guarantees + solver/validator round-trip
      if (type === 'shortest-path') {
        assert.ok(nodeIds.has(graph.start));
        assert.ok(nodeIds.has(graph.target));
        assert.notEqual(graph.start, graph.target);
        assert.ok(graph.edges.every((e) => e.directed === false));
        assert.ok(isReachable(graph, graph.start, graph.target), 'Target not reachable from start');
      } else if (type === 'mst') {
        assert.ok(graph.edges.every((e) => e.directed === false));
        assert.ok(isConnectedUndirected(graph), 'MST graph is not connected');
        assert.ok(graph.edges.length >= graph.nodes.length);
      } else if (type === 'topo-sort') {
        assert.ok(graph.edges.every((e) => e.directed === true));
        assert.ok(isDirectedAcyclic(graph), 'Topo-sort graph contains a cycle');
        assert.equal(
          isValidTopoOrder(graph, graph.nodes.map((n) => n.id)),
          false,
          'Topo-sort initial node array should not already be a valid topological order'
        );
      } else if (type === 'max-flow') {
        assert.ok(nodeIds.has(graph.source));
        assert.ok(nodeIds.has(graph.sink));
        assert.notEqual(graph.source, graph.sink);
        assert.ok(graph.edges.every((e) => e.directed === true && e.capacity >= 1));
        assert.ok(isReachable(graph, graph.source, graph.sink), 'Sink not reachable from source');
      }

      const solved = solvePuzzle(graph);
      assert.equal(solved.valid, true, `Solver failed on ${type} seed=${seed}`);
      assert.ok(Array.isArray(solved.steps) && solved.steps.length >= 2);
      for (let s = 0; s < solved.steps.length; s++) {
        assert.equal(solved.steps[s].index, s);
        assert.ok(
          typeof solved.steps[s].caption === 'string' && solved.steps[s].caption.trim().length > 0,
          'Step missing human caption'
        );
      }
    }
  }
});

// ---------------------------------------------------------------------------
// 2. Solvers match independent brute-force references on small graphs (5..7 nodes)
// ---------------------------------------------------------------------------

test('2. Solvers match independent brute-force references on 5..7 node graphs across all 4 types', () => {
  const TRIALS = 40;

  for (let i = 0; i < TRIALS; i++) {
    // Difficulty 1 yields 5..6 nodes; also mix difficulty 2 and verify <= 7 nodes
    const difficulty = i < 30 ? 1 : 2;
    const seed = `bf-check-${i}`;

    // 2a. Shortest Path (Dijkstra vs DFS all simple paths)
    {
      const g = generatePuzzle('shortest-path', seed, difficulty);
      if (g.nodes.length <= 7) {
        const solved = solvePuzzle(g);
        const expectedCost = bruteForceShortestPath(g);
        assert.equal(solved.valid, true);
        assert.equal(solved.optimalCost, expectedCost);
        const check = validateSolution(g, solved.solution);
        assert.equal(check.cost, expectedCost);
      }
    }

    // 2b. MST (Kruskal vs all (n-1)-edge spanning trees)
    {
      const g = generatePuzzle('mst', seed, difficulty);
      if (g.nodes.length <= 7) {
        const solved = solvePuzzle(g);
        const expectedCost = bruteForceMstCost(g);
        assert.equal(solved.valid, true);
        assert.equal(solved.optimalCost, expectedCost);
        const check = validateSolution(g, solved.solution);
        assert.equal(check.cost, expectedCost);
      }
    }

    // 2c. Topo-Sort (Kahn vs backtracking permutation existence + validity)
    {
      const g = generatePuzzle('topo-sort', seed, difficulty);
      if (g.nodes.length <= 7) {
        const solved = solvePuzzle(g);
        assert.equal(solved.valid, true);
        assert.equal(bruteForceHasValidTopoOrder(g), true);
        assert.equal(isValidTopoOrder(g, solved.solution.order), true);
        assert.equal(solved.optimalCost, g.nodes.length);
      }
    }

    // 2d. Max-Flow (Edmonds-Karp vs brute-force Min-Cut over all 2^(n-2) cuts)
    {
      const g = generatePuzzle('max-flow', seed, difficulty);
      if (g.nodes.length <= 7) {
        const solved = solvePuzzle(g);
        const expectedMaxFlow = bruteForceMinCut(g);
        assert.equal(solved.valid, true);
        assert.equal(solved.optimalCost, expectedMaxFlow);
        const flowState = computeFlowState(g, solved.solution.flows);
        assert.equal(flowState.valid, true);
        assert.equal(flowState.totalFlow, expectedMaxFlow);
      }
    }
  }
});

// ---------------------------------------------------------------------------
// 3. validateSolution accepts all solver outputs (ratio=1, stars=3) and rejects invalid moves
// ---------------------------------------------------------------------------

test('3a. validateSolution accepts every solver output with valid=true, ratio=1.0, stars=3', () => {
  for (const type of PUZZLE_TYPES) {
    for (let i = 0; i < 220; i++) {
      const difficulty = (i % 5) + 1;
      const g = generatePuzzle(type, 5000 + i, difficulty);
      const solved = solvePuzzle(g);
      const res = validateSolution(g, solved.solution);
      assert.equal(res.valid, true, `${type} i=${i} rejected: ${res.reason}`);
      assert.equal(res.ratio, 1);
      assert.equal(res.stars, 3);
      assert.equal(res.cost, solved.optimalCost);
      assert.equal(res.optimalCost, solved.optimalCost);
    }
  }
});

test('3b. validateSolution rejects invalid moves across all 4 puzzle types', () => {
  // Shortest-path invalid cases
  {
    const g = {
      type: 'shortest-path',
      start: 'a',
      target: 'd',
      nodes: [
        { id: 'a', label: 'A', x: 100, y: 200 },
        { id: 'b', label: 'B', x: 300, y: 100 },
        { id: 'c', label: 'C', x: 300, y: 300 },
        { id: 'd', label: 'D', x: 500, y: 200 },
      ],
      edges: [
        { id: 'e0', from: 'a', to: 'b', weight: 5, capacity: 0, directed: false },
        { id: 'e1', from: 'b', to: 'd', weight: 5, capacity: 0, directed: false },
        { id: 'e2', from: 'a', to: 'c', weight: 6, capacity: 0, directed: false },
        { id: 'e3', from: 'c', to: 'd', weight: 5, capacity: 0, directed: false },
        { id: 'e4', from: 'b', to: 'c', weight: 1, capacity: 0, directed: false },
      ],
    };
    // Broken path (a -> d directly has no edge)
    assert.equal(validateSolution(g, ['a', 'd']).valid, false);
    assert.equal(validateSolution(g, ['a', 'd']).stars, 0);
    // Wrong start / wrong end
    assert.equal(validateSolution(g, ['b', 'd']).valid, false);
    assert.equal(validateSolution(g, ['a', 'b']).valid, false);
    // Empty / revisited node (cycle)
    assert.equal(validateSolution(g, []).valid, false);
    assert.equal(validateSolution(g, ['a', 'b', 'c', 'b', 'd']).valid, false);
    // Suboptimal path: a->c->d = 11 vs optimal a->b->d = 10 -> ratio = 10/11 >= 0.9 -> 2 stars!
    const twoStar = validateSolution(g, ['a', 'c', 'd']);
    assert.equal(twoStar.valid, true);
    assert.equal(twoStar.stars, 2);
    assert.ok(twoStar.ratio >= 0.9 && twoStar.ratio < 1);
    // Worse path: a->b->c->d = 5+1+5 = 11 (Wait: make weight 20 for 1 star)
    g.edges[2].weight = 20; // a->c->d = 25, opt = 10, ratio = 0.4 -> 1 star
    const oneStar = validateSolution(g, ['a', 'c', 'd']);
    assert.equal(oneStar.valid, true);
    assert.equal(oneStar.stars, 1);
    assert.ok(oneStar.ratio < 0.9 && oneStar.ratio > 0);
  }

  // MST invalid cases
  {
    const g = {
      type: 'mst',
      nodes: [
        { id: 'a', label: 'A', x: 100, y: 100 },
        { id: 'b', label: 'B', x: 300, y: 100 },
        { id: 'c', label: 'C', x: 300, y: 300 },
        { id: 'd', label: 'D', x: 100, y: 300 },
      ],
      edges: [
        { id: 'e0', from: 'a', to: 'b', weight: 3, capacity: 0, directed: false },
        { id: 'e1', from: 'b', to: 'c', weight: 3, capacity: 0, directed: false },
        { id: 'e2', from: 'c', to: 'd', weight: 4, capacity: 0, directed: false },
        { id: 'e3', from: 'a', to: 'c', weight: 4, capacity: 0, directed: false },
        { id: 'e4', from: 'a', to: 'd', weight: 10, capacity: 0, directed: false },
      ],
    };
    // Cycle (a-b, b-c, a-c)
    assert.equal(validateSolution(g, ['e0', 'e1', 'e3']).valid, false);
    // Under-spanning (only 2 edges)
    assert.equal(validateSolution(g, ['e0', 'e1']).valid, false);
    // Duplicate / unknown edge
    assert.equal(validateSolution(g, ['e0', 'e0', 'e1']).valid, false);
    assert.equal(validateSolution(g, ['e0', 'e1', 'nope']).valid, false);
    // Suboptimal spanning tree: e0(3) + e1(3) + e4(10) = 16 vs opt 10 -> 1 star
    const oneStar = validateSolution(g, ['e0', 'e1', 'e4']);
    assert.equal(oneStar.valid, true);
    assert.equal(oneStar.stars, 1);
    // Suboptimal 2 stars: e0(3) + e2(4) + e3(4) = 11 vs opt 10 -> ratio 10/11 >= 0.9 -> 2 stars
    const twoStar = validateSolution(g, ['e0', 'e2', 'e3']);
    assert.equal(twoStar.valid, true);
    assert.equal(twoStar.stars, 2);
  }

  // Topo-sort invalid cases
  {
    const g = generatePuzzle('topo-sort', 123, 1);
    const solved = solvePuzzle(g);
    const validOrder = solved.solution.order;
    // Reversed dependency
    const reversed = validOrder.slice().reverse();
    assert.equal(validateSolution(g, reversed).valid, false);
    assert.equal(validateSolution(g, reversed).stars, 0);
    // Missing node
    assert.equal(validateSolution(g, validOrder.slice(0, -1)).valid, false);
    // Duplicate node
    assert.equal(validateSolution(g, [validOrder[0], ...validOrder.slice(0, -1)]).valid, false);
    // Unknown node
    assert.equal(validateSolution(g, [...validOrder.slice(0, -1), 'unknown']).valid, false);
    // Initial nodes array (guaranteed invalid)
    assert.equal(validateSolution(g, g.nodes.map((n) => n.id)).valid, false);
  }

  // Max-flow invalid cases
  {
    const g = {
      type: 'max-flow',
      source: 's',
      sink: 't',
      nodes: [
        { id: 's', label: 'S', x: 100, y: 200 },
        { id: 'm', label: 'M', x: 300, y: 200 },
        { id: 't', label: 'T', x: 500, y: 200 },
      ],
      edges: [
        { id: 'e0', from: 's', to: 'm', weight: 1, capacity: 10, directed: true },
        { id: 'e1', from: 'm', to: 't', weight: 1, capacity: 10, directed: true },
      ],
    };
    // Over-capacity
    assert.equal(validateSolution(g, { e0: 11, e1: 11 }).valid, false);
    // Unbalanced intermediate node
    assert.equal(validateSolution(g, { e0: 5, e1: 3 }).valid, false);
    // Negative flow
    assert.equal(validateSolution(g, { e0: -1, e1: -1 }).valid, false);
    // Zero flow when optimal > 0
    assert.equal(validateSolution(g, { e0: 0, e1: 0 }).valid, false);
    // Unknown edge
    assert.equal(validateSolution(g, { e0: 5, e1: 5, bad: 1 }).valid, false);
    // Suboptimal 2 stars (flow 9 / 10 = 0.9)
    const twoStar = validateSolution(g, new Map([['e0', 9], ['e1', 9]]));
    assert.equal(twoStar.valid, true);
    assert.equal(twoStar.stars, 2);
    // Suboptimal 1 star (flow 5 / 10 = 0.5)
    const oneStar = validateSolution(g, { flows: { e0: 5, e1: 5 } });
    assert.equal(oneStar.valid, true);
    assert.equal(oneStar.stars, 1);
  }
});

// ---------------------------------------------------------------------------
// 4. Determinism: same seed produces byte-identical puzzle JSON
// ---------------------------------------------------------------------------

test('4. Same seed deterministically produces byte-identical puzzle & solver JSON', () => {
  const seeds = [0, 1, 42, 999999, 'alpha', '2026-12-08', 'daily-determinism'];
  for (const type of PUZZLE_TYPES) {
    for (const seed of seeds) {
      for (const difficulty of [1, 3, 5]) {
        const g1 = generatePuzzle(type, seed, difficulty);
        const g2 = generatePuzzle(type, seed, difficulty);
        assert.equal(JSON.stringify(g1), JSON.stringify(g2));

        const s1 = solvePuzzle(g1);
        const s2 = solvePuzzle(g2);
        assert.equal(JSON.stringify(s1), JSON.stringify(s2));
      }
    }
  }
});

// ---------------------------------------------------------------------------
// 5. Seed / daily seed distribution check (chi-squared & bucket spread)
// ---------------------------------------------------------------------------

test('5. Seed, daily seed, type, difficulty, and cost distribution are not clustered', () => {
  // 5a. PRNG uniformity across 10 buckets (10,000 samples)
  {
    const rng = mulberry32('distribution-check');
    const buckets = new Array(10).fill(0);
    const N = 10000;
    for (let i = 0; i < N; i++) {
      const idx = Math.min(9, Math.floor(rng() * 10));
      buckets[idx]++;
    }
    const chi2 = chiSquared(buckets, N / 10);
    // df = 9, p < 0.001 critical value is 27.88
    assert.ok(chi2 < 27.88, `mulberry32 chi2=${chi2.toFixed(2)} indicates clustering`);
  }

  // 5b. Daily seed hash uniformity + type/difficulty/cost spread across 365 days of 2026
  const seedBuckets = new Array(10).fill(0);
  const typeCounts = new Map(PUZZLE_TYPES.map((t) => [t, 0]));
  const diffCounts = new Array(5).fill(0);
  const costsByType = new Map(PUZZLE_TYPES.map((t) => [t, []]));

  const startYear = 2026;
  const DAYS = 365;
  for (let d = 0; d < DAYS; d++) {
    const dt = new Date(startYear, 0, 1 + d, 12, 0, 0);
    const yyyyMmDd = formatLocalDate(dt);
    const seed = dailySeedForDate(yyyyMmDd);
    assert.equal(seed, dailySeedForDate(dt));

    const b = Math.min(9, Math.floor((seed / 4294967296) * 10));
    seedBuckets[b]++;

    const daily = getDailyChallenge(yyyyMmDd);
    typeCounts.set(daily.type, typeCounts.get(daily.type) + 1);
    diffCounts[daily.difficulty - 1]++;
    const solved = solvePuzzle(daily.graph);
    costsByType.get(daily.type).push(solved.optimalCost);
  }

  // Seed hash buckets chi-squared (df=9, crit p=0.001 is 27.88)
  const seedChi2 = chiSquared(seedBuckets, DAYS / 10);
  assert.ok(seedChi2 < 27.88, `Daily seed hash chi2=${seedChi2.toFixed(2)} clustered: [${seedBuckets}]`);

  // Puzzle types across 365 days (4 buckets, df=3, crit p=0.001 is 16.27)
  const tArr = Array.from(typeCounts.values());
  const typeChi2 = chiSquared(tArr, DAYS / 4);
  assert.ok(typeChi2 < 16.27, `Daily type chi2=${typeChi2.toFixed(2)} skewed: [${tArr}]`);

  // Difficulties across 365 days (5 buckets, df=4, crit p=0.001 is 18.47)
  const diffChi2 = chiSquared(diffCounts, DAYS / 5);
  assert.ok(diffChi2 < 18.47, `Daily difficulty chi2=${diffChi2.toFixed(2)} skewed: [${diffCounts}]`);

  // Optimal costs should vary meaningfully across each puzzle type
  for (const type of PUZZLE_TYPES) {
    const uniqueCosts = new Set(costsByType.get(type));
    assert.ok(
      uniqueCosts.size >= 5,
      `Expected >= 5 distinct optimal costs for ${type}, got ${uniqueCosts.size}`
    );
  }
});

// ---------------------------------------------------------------------------
// 6. All helper rules & campaign functions
// ---------------------------------------------------------------------------

test('6a. rng helpers: hashSeed, randInt, pick, shuffle', () => {
  assert.notEqual(hashSeed('2026-01-01'), hashSeed('2026-01-02'));
  assert.equal(hashSeed('abc'), hashSeed('abc'));
  const rng = mulberry32(77);
  for (let i = 0; i < 100; i++) {
    const v = randInt(rng, 3, 7);
    assert.ok(Number.isInteger(v) && v >= 3 && v <= 7);
  }
  assert.throws(() => randInt(rng, 5, 2), RangeError);
  assert.throws(() => pick(rng, []), RangeError);
  const src = [1, 2, 3, 4, 5];
  const sh = shuffle(rng, src);
  assert.deepEqual(src, [1, 2, 3, 4, 5]);
  assert.deepEqual(sh.slice().sort((a, b) => a - b), src);
});

test('6b. canWalkEdge enforces start, adjacency, directionality, simple path, and target stop', () => {
  const undirected = {
    start: 'n0',
    target: 'n2',
    nodes: [{ id: 'n0' }, { id: 'n1' }, { id: 'n2' }, { id: 'n3' }],
    edges: [
      { id: 'e0', from: 'n0', to: 'n1', directed: false },
      { id: 'e1', from: 'n1', to: 'n2', directed: false },
      { id: 'e2', from: 'n2', to: 'n3', directed: false },
    ],
  };

  assert.equal(canWalkEdge(undirected, [], 'n0'), true);
  assert.equal(canWalkEdge(undirected, [], 'n1'), false);
  assert.equal(canWalkEdge(undirected, ['n0'], 'n1'), true);
  assert.equal(canWalkEdge(undirected, ['n0'], 'n2'), false);
  assert.equal(canWalkEdge(undirected, ['n0', 'n1'], 'n0'), false); // no revisit
  assert.equal(canWalkEdge(undirected, ['n0', 'n1'], 'n2'), true);
  assert.equal(canWalkEdge(undirected, ['n0', 'n1', 'n2'], 'n3'), false); // past target
  assert.equal(canWalkEdge(undirected, ['n0'], 'unknown'), false);

  const directed = {
    start: 'n0',
    target: 'n1',
    nodes: [{ id: 'n0' }, { id: 'n1' }],
    edges: [{ id: 'e0', from: 'n1', to: 'n0', directed: true }],
  };
  assert.equal(canWalkEdge(directed, ['n0'], 'n1'), false);
});

test('6c. wouldCreateCycle detects tree cycles accurately', () => {
  const g = {
    nodes: [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }],
    edges: [
      { id: 'e0', from: 'a', to: 'b' },
      { id: 'e1', from: 'b', to: 'c' },
      { id: 'e2', from: 'a', to: 'c' },
      { id: 'e3', from: 'c', to: 'd' },
      { id: 'e4', from: 'a', to: 'a' },
    ],
  };

  assert.equal(wouldCreateCycle(g, [], 'e0'), false);
  assert.equal(wouldCreateCycle(g, ['e0'], 'e1'), false);
  assert.equal(wouldCreateCycle(g, ['e0', 'e1'], 'e2'), true);
  assert.equal(wouldCreateCycle(g, ['e0', 'e1'], 'e3'), false);
  assert.equal(wouldCreateCycle(g, ['e0', 'e1'], 'e4'), true); // self-loop
  assert.equal(wouldCreateCycle(g, ['e0', 'e1'], 'missing'), false);
});

test('6d. computeFlowState & computeStars cover saturation, balance, and star thresholds', () => {
  const g = {
    source: 's',
    sink: 't',
    nodes: [
      { id: 's', label: 'S' },
      { id: 'u', label: 'U' },
      { id: 't', label: 'T' },
    ],
    edges: [
      { id: 'e0', from: 's', to: 'u', capacity: 5 },
      { id: 'e1', from: 'u', to: 't', capacity: 8 },
    ],
  };

  const valid = computeFlowState(g, { e0: 5, e1: 5 });
  assert.equal(valid.valid, true);
  assert.equal(valid.totalFlow, 5);
  assert.equal(valid.sourceOutFlow, 5);
  assert.equal(valid.sinkInFlow, 5);
  assert.equal(valid.edgeStates.e0.saturated, true);
  assert.equal(valid.edgeStates.e1.saturated, false);
  assert.equal(valid.nodeStates.u.balanced, true);
  assert.deepEqual(valid.violations, []);

  const over = computeFlowState(g, { e0: 6, e1: 6 });
  assert.equal(over.valid, false);
  assert.equal(over.edgeStates.e0.overCapacity, true);
  assert.ok(over.violations.some((v) => v.kind === 'over-capacity'));

  const unbal = computeFlowState(g, { e0: 4, e1: 2 });
  assert.equal(unbal.valid, false);
  assert.equal(unbal.nodeStates.u.balanced, false);
  assert.ok(unbal.violations.some((v) => v.kind === 'unbalanced-node'));

  // computeStars boundary checks
  assert.equal(computeStars(false, 1), 0);
  assert.equal(computeStars(false, 0.95), 0);
  assert.equal(computeStars(true, 1), 3);
  assert.equal(computeStars(true, 0.9), 2);
  assert.equal(computeStars(true, 0.99), 2);
  assert.equal(computeStars(true, 0.8999), 1);
  assert.equal(computeStars(true, 0), 1);
});

test('6e. getHint works across initial, partial, invalid, and solved states for all 4 types', () => {
  for (const type of PUZZLE_TYPES) {
    const g = generatePuzzle(type, `hint-${type}`, 2);
    const solved = solvePuzzle(g);

    const hEmpty = getHint(g, undefined);
    assert.ok(typeof hEmpty.caption === 'string' && hEmpty.caption.length > 0);
    assert.ok(Array.isArray(hEmpty.highlightNodes));
    assert.ok(Array.isArray(hEmpty.highlightEdges));
    assert.ok(typeof hEmpty.suggestion === 'object');

    const hSolved = getHint(g, solved.solution);
    assert.ok(typeof hSolved.caption === 'string' && hSolved.caption.length > 0);
  }

  // Partial states
  const sp = generatePuzzle('shortest-path', 'hint-sp', 2);
  const spHint = getHint(sp, [sp.start]);
  assert.ok(spHint.suggestion.nextNodeId);

  const mst = generatePuzzle('mst', 'hint-mst', 2);
  const mstHint = getHint(mst, [solvePuzzle(mst).solution.selectedEdgeIds[0]]);
  assert.ok(mstHint.suggestion.edgeId);

  const topo = generatePuzzle('topo-sort', 'hint-topo', 2);
  const topoOrder = solvePuzzle(topo).solution.order;
  const badTopoHint = getHint(topo, [topoOrder[topoOrder.length - 1], topoOrder[0]]);
  assert.ok(badTopoHint.suggestion.moveNodeId || badTopoHint.suggestion.nextNodeId);

  const mf = generatePuzzle('max-flow', 'hint-mf', 2);
  const mfBadHint = getHint(mf, { [mf.edges[0].id]: mf.edges[0].capacity + 5 });
  assert.ok(mfBadHint.suggestion.fixViolation);
});

test('6f. getWorlds (4x5 = 20 levels) & getDailyChallenge produce valid, solvable puzzles', () => {
  const worlds = getWorlds();
  assert.equal(worlds.length, 4);
  const seenSeeds = new Set();

  for (let w = 0; w < worlds.length; w++) {
    const world = worlds[w];
    assert.equal(world.worldNumber, w + 1);
    assert.equal(world.levels.length, 5);
    for (let l = 0; l < world.levels.length; l++) {
      const lvl = world.levels[l];
      assert.equal(lvl.levelNumber, l + 1);
      assert.equal(lvl.difficulty, l + 1);
      assert.equal(lvl.type, world.type);
      assert.ok(!seenSeeds.has(`${lvl.type}:${lvl.seed}`));
      seenSeeds.add(`${lvl.type}:${lvl.seed}`);

      const g = generatePuzzle(lvl.type, lvl.seed, lvl.difficulty);
      const solved = solvePuzzle(g);
      assert.equal(solved.valid, true);
      const val = validateSolution(g, solved.solution);
      assert.equal(val.valid, true);
      assert.equal(val.stars, 3);
    }
  }

  const d1 = getDailyChallenge('2026-12-08');
  const d2 = getDailyChallenge(new Date(2026, 11, 8, 12, 0, 0));
  const d3 = getDailyChallenge('2026-12-09');
  assert.equal(JSON.stringify(d1), JSON.stringify(d2));
  assert.notEqual(d1.seed, d3.seed);
  assert.equal(validateSolution(d1.graph, solvePuzzle(d1.graph).solution).stars, 3);
});

// ---------------------------------------------------------------------------
// 7. Topo-sort optimality metric: priority-inversion scoring (< 3 stars)
// ---------------------------------------------------------------------------

function countInversionsRef(order, optOrder) {
  const optPos = new Map(optOrder.map((id, idx) => [id, idx]));
  let inv = 0;
  for (let i = 0; i < order.length; i++) {
    for (let j = i + 1; j < order.length; j++) {
      if (optPos.get(order[i]) > optPos.get(order[j])) inv++;
    }
  }
  return inv;
}

function reverseTieBreakTopoOrder(graph) {
  const labels = new Map(graph.nodes.map((n) => [n.id, String(n.label ?? n.id)]));
  const cmp = (a, b) =>
    labels.get(a).localeCompare(labels.get(b), 'en') || String(a).localeCompare(String(b), 'en');
  const inDeg = new Map(graph.nodes.map((n) => [n.id, 0]));
  const adj = new Map(graph.nodes.map((n) => [n.id, []]));
  for (const e of graph.edges) {
    adj.get(e.from).push(e.to);
    inDeg.set(e.to, inDeg.get(e.to) + 1);
  }
  const ready = graph.nodes
    .filter((n) => inDeg.get(n.id) === 0)
    .map((n) => n.id)
    .sort((a, b) => cmp(b, a));
  const order = [];
  let sawTie = false;
  while (ready.length > 0) {
    if (ready.length > 1) sawTie = true;
    const u = ready.shift();
    order.push(u);
    for (const v of adj.get(u)) {
      const nd = inDeg.get(v) - 1;
      inDeg.set(v, nd);
      if (nd === 0) {
        ready.push(v);
        ready.sort((a, b) => cmp(b, a));
      }
    }
  }
  return { order, sawTie };
}

test('7. Topo-sort optimality metric scores valid tie-break violations with cost > N, ratio < 1.0, stars < 3', () => {
  // 7a. Small 4-node fixture: A and B are both ready initially (A -> C, B -> D)
  {
    const g = {
      type: 'topo-sort',
      nodes: [
        { id: 'a', label: 'A', x: 100, y: 120 },
        { id: 'b', label: 'B', x: 100, y: 280 },
        { id: 'c', label: 'C', x: 350, y: 120 },
        { id: 'd', label: 'D', x: 350, y: 280 },
      ],
      edges: [
        { id: 'e0', from: 'a', to: 'c', weight: 1, capacity: 0, directed: true },
        { id: 'e1', from: 'b', to: 'd', weight: 1, capacity: 0, directed: true },
      ],
    };
    const solved = solvePuzzle(g);
    assert.equal(solved.valid, true);
    assert.deepEqual(solved.solution.order, ['a', 'b', 'c', 'd']);
    assert.equal(solved.optimalCost, 4);

    const optVal = validateSolution(g, ['a', 'b', 'c', 'd']);
    assert.equal(optVal.valid, true);
    assert.equal(optVal.cost, 4);
    assert.equal(optVal.optimalCost, 4);
    assert.equal(optVal.ratio, 1);
    assert.equal(optVal.stars, 3);

    // Valid topological order picking B before A: 1 inversion (<= ceil(4/4)=1) => 2 stars
    const alt = ['b', 'a', 'c', 'd'];
    assert.equal(isValidTopoOrder(g, alt), true);
    const subVal = validateSolution(g, alt);
    assert.equal(subVal.valid, true);
    assert.equal(subVal.cost, 5);
    assert.equal(subVal.optimalCost, 4);
    assert.equal(subVal.ratio, 0.8);
    assert.ok(subVal.ratio < 1.0);
    assert.ok(subVal.stars < 3);
    assert.equal(subVal.stars, 2);

    // 3 inversions (> ceil(4/4)=1): ['b', 'd', 'a', 'c'] => 1 star
    const oneStarAlt = ['b', 'd', 'a', 'c'];
    assert.equal(isValidTopoOrder(g, oneStarAlt), true);
    const oneStarVal = validateSolution(g, oneStarAlt);
    assert.equal(oneStarVal.valid, true);
    assert.equal(oneStarVal.cost, 7);
    assert.equal(oneStarVal.stars, 1);

    const hint = getHint(g, alt);
    assert.equal(hint.suggestion.moveNodeId, 'a');
    assert.equal(hint.suggestion.beforeNodeId, 'b');
  }

  // 7b. 10-node fixture verifying computeTopoStars threshold (ceil(10/4) = 3): 1..3 inv -> 2 stars, 4+ inv -> 1 star
  {
    const nodes = [];
    const ids = [];
    for (let i = 0; i < 10; i++) {
      const lbl = String.fromCharCode(65 + i);
      const id = lbl.toLowerCase();
      ids.push(id);
      nodes.push({ id, label: lbl, x: 80 + i * 60, y: 200 });
    }
    // Chain C->D->...->J, while A and B are independent roots
    const edges = [];
    for (let i = 2; i < 9; i++) {
      edges.push({
        id: `e${i}`,
        from: ids[i],
        to: ids[i + 1],
        weight: 1,
        capacity: 0,
        directed: true,
      });
    }
    const g = { type: 'topo-sort', nodes, edges };
    const solved = solvePuzzle(g);
    assert.deepEqual(solved.solution.order, ids);
    assert.equal(solved.optimalCost, 10);

    // Swap A and B (1 inversion <= 3): cost = 11 => 2 stars (< 3)
    const oneInv = ['b', 'a', ...ids.slice(2)];
    const twoStar = validateSolution(g, oneInv);
    assert.equal(twoStar.valid, true);
    assert.equal(twoStar.cost, 11);
    assert.ok(twoStar.ratio < 1.0);
    assert.equal(twoStar.stars, 2);

    // Move C before A and B (2 inversions: (C,A) and (C,B), 2 <= ceil(10/4)=3): cost = 12 => 2 stars
    const twoInv = ['c', 'a', 'b', ...ids.slice(3)];
    assert.equal(isValidTopoOrder(g, twoInv), true);
    const twoStarTwoInv = validateSolution(g, twoInv);
    assert.equal(twoStarTwoInv.valid, true);
    assert.equal(twoStarTwoInv.cost, 12);
    assert.equal(twoStarTwoInv.stars, 2);

    // Move C and D before A and B (4 inversions > ceil(10/4)=3): cost = 14 => 1 star
    const fourInv = ['c', 'd', 'a', 'b', ...ids.slice(4)];
    assert.equal(isValidTopoOrder(g, fourInv), true);
    const oneStar = validateSolution(g, fourInv);
    assert.equal(oneStar.valid, true);
    assert.equal(oneStar.cost, 14);
    assert.equal(oneStar.stars, 1);
  }

  // 7c. Generated DAGs across difficulties 1..5
  let testedAlternates = 0;
  for (let i = 0; i < 60; i++) {
    const difficulty = (i % 5) + 1;
    const g = generatePuzzle('topo-sort', `topo-metric-${i}`, difficulty);
    const solved = solvePuzzle(g);
    assert.equal(solved.valid, true);
    assert.equal(solved.optimalCost, g.nodes.length);

    const optRes = validateSolution(g, solved.solution);
    assert.equal(optRes.valid, true);
    assert.equal(optRes.stars, 3);
    assert.equal(optRes.ratio, 1);

    const { order: altOrder, sawTie } = reverseTieBreakTopoOrder(g);
    if (sawTie) {
      testedAlternates++;
      assert.equal(isValidTopoOrder(g, altOrder), true);
      assert.notDeepEqual(altOrder, solved.solution.order);
      const expectedInv = countInversionsRef(altOrder, solved.solution.order);
      assert.ok(expectedInv > 0, `Expected positive inversions on ${i}`);

      const altRes = validateSolution(g, altOrder);
      assert.equal(altRes.valid, true);
      assert.equal(altRes.optimalCost, g.nodes.length);
      assert.equal(altRes.cost, g.nodes.length + expectedInv);
      assert.ok(altRes.cost > altRes.optimalCost);
      assert.ok(altRes.ratio < 1.0);
      assert.ok(altRes.stars < 3 && altRes.stars >= 1);

      const hint = getHint(g, altOrder);
      assert.ok(hint.suggestion.moveNodeId && hint.suggestion.beforeNodeId);
    }
  }
  assert.ok(testedAlternates >= 40, `Expected >= 40 generated DAGs with tie choices, got ${testedAlternates}`);
});

// ---------------------------------------------------------------------------
// 8. Standalone Max-Flow test: independent bruteForceMinCut + conservation
// ---------------------------------------------------------------------------

function verifyMaxFlowIndependently(graph, flows, expectedMinCut) {
  const inFlow = new Map(graph.nodes.map((n) => [n.id, 0]));
  const outFlow = new Map(graph.nodes.map((n) => [n.id, 0]));

  for (const edge of graph.edges) {
    const f = flows[edge.id];
    assert.ok(Number.isFinite(f), `Non-finite flow on edge ${edge.id}`);
    assert.ok(f >= 0, `Negative flow ${f} on edge ${edge.id}`);
    assert.ok(f <= edge.capacity, `Edge ${edge.id} flow ${f} > capacity ${edge.capacity}`);
    outFlow.set(edge.from, outFlow.get(edge.from) + f);
    inFlow.set(edge.to, inFlow.get(edge.to) + f);
  }

  for (const node of graph.nodes) {
    if (node.id === graph.source || node.id === graph.sink) continue;
    assert.equal(
      inFlow.get(node.id),
      outFlow.get(node.id),
      `Flow conservation violated at intermediate node ${node.id}: in=${inFlow.get(node.id)}, out=${outFlow.get(node.id)}`
    );
  }

  const netSourceOut = outFlow.get(graph.source) - inFlow.get(graph.source);
  const netSinkIn = inFlow.get(graph.sink) - outFlow.get(graph.sink);
  assert.equal(netSourceOut, expectedMinCut, `Source outflow ${netSourceOut} != min-cut ${expectedMinCut}`);
  assert.equal(netSinkIn, expectedMinCut, `Sink inflow ${netSinkIn} != min-cut ${expectedMinCut}`);
}

test('8. Standalone Max-Flow matches independent 2^(n-2) bruteForceMinCut and conservation laws', () => {
  // 8a. Explicit augmenting-path / residual-backedge fixtures (greedy DFS without backedges fails)
  const fixtures = [
    {
      // Classic 4-node residual-backedge diamond: s->a(10), s->b(10), a->b(1), a->t(10), b->t(10) -> min-cut = 20
      type: 'max-flow',
      source: 's',
      sink: 't',
      nodes: [
        { id: 's', label: 'S', x: 80, y: 260 },
        { id: 'a', label: 'A', x: 350, y: 120 },
        { id: 'b', label: 'B', x: 350, y: 400 },
        { id: 't', label: 'T', x: 640, y: 260 },
      ],
      edges: [
        { id: 'e0', from: 's', to: 'a', weight: 1, capacity: 10, directed: true },
        { id: 'e1', from: 's', to: 'b', weight: 1, capacity: 10, directed: true },
        { id: 'e2', from: 'a', to: 'b', weight: 1, capacity: 1, directed: true },
        { id: 'e3', from: 'a', to: 't', weight: 1, capacity: 10, directed: true },
        { id: 'e4', from: 'b', to: 't', weight: 1, capacity: 10, directed: true },
      ],
    },
    {
      // Asymmetric 6-node network where greedy s->a->b->t saturates bottleneck a->b (1) unless rerouted
      type: 'max-flow',
      source: 's',
      sink: 't',
      nodes: [
        { id: 's', label: 'S', x: 80, y: 260 },
        { id: 'a', label: 'A', x: 260, y: 120 },
        { id: 'b', label: 'B', x: 260, y: 400 },
        { id: 'c', label: 'C', x: 500, y: 120 },
        { id: 'd', label: 'D', x: 500, y: 400 },
        { id: 't', label: 'T', x: 700, y: 260 },
      ],
      edges: [
        { id: 'e0', from: 's', to: 'a', weight: 1, capacity: 8, directed: true },
        { id: 'e1', from: 's', to: 'b', weight: 1, capacity: 7, directed: true },
        { id: 'e2', from: 'a', to: 'b', weight: 1, capacity: 4, directed: true },
        { id: 'e3', from: 'a', to: 'c', weight: 1, capacity: 5, directed: true },
        { id: 'e4', from: 'b', to: 'd', weight: 1, capacity: 9, directed: true },
        { id: 'e5', from: 'c', to: 'd', weight: 1, capacity: 2, directed: true },
        { id: 'e6', from: 'c', to: 't', weight: 1, capacity: 4, directed: true },
        { id: 'e7', from: 'd', to: 't', weight: 1, capacity: 10, directed: true },
      ],
    },
  ];

  for (const g of fixtures) {
    const cutCount = 1 << (g.nodes.length - 2);
    assert.equal(cutCount, 2 ** (g.nodes.length - 2));
    const minCut = bruteForceMinCut(g);
    const solved = solvePuzzle(g);
    assert.equal(solved.valid, true);
    assert.equal(solved.optimalCost, minCut);
    verifyMaxFlowIndependently(g, solved.solution.flows, minCut);
    const val = validateSolution(g, solved.solution);
    assert.equal(val.valid, true);
    assert.equal(val.cost, minCut);
    assert.equal(val.stars, 3);
  }

  // 8b. 50 generated small max-flow graphs (n <= 8 => <= 64 cuts each)
  let checkedSmall = 0;
  for (let i = 0; i < 60; i++) {
    const difficulty = i < 40 ? 1 : 2;
    const g = generatePuzzle('max-flow', `mf-mincut-${i}`, difficulty);
    if (g.nodes.length <= 8) {
      checkedSmall++;
      const minCut = bruteForceMinCut(g);
      const solved = solvePuzzle(g);
      assert.equal(solved.valid, true);
      assert.equal(solved.optimalCost, minCut, `seed mf-mincut-${i}: solver ${solved.optimalCost} != minCut ${minCut}`);
      verifyMaxFlowIndependently(g, solved.solution.flows, minCut);
      const val = validateSolution(g, solved.solution);
      assert.equal(val.valid, true);
      assert.equal(val.stars, 3);
      assert.equal(val.ratio, 1);
    }
  }
  assert.ok(checkedSmall >= 40, `Expected >= 40 small max-flow graphs, got ${checkedSmall}`);
});

// ---------------------------------------------------------------------------
// 9. Deterministic local-date daily seed tests (local YYYY-MM-DD vs UTC shift)
// ---------------------------------------------------------------------------

test('9. Local-date daily seed uses local YYYY-MM-DD near midnight and ignores UTC shift', () => {
  // Explicit local Dates near start and end of local calendar day
  const earlyLocal = new Date(2026, 5, 15, 0, 1, 0);
  const lateLocal = new Date(2026, 5, 15, 23, 59, 59);

  assert.equal(formatLocalDate(earlyLocal), '2026-06-15');
  assert.equal(formatLocalDate(lateLocal), '2026-06-15');
  assert.equal(dailySeedForDate(earlyLocal), dailySeedForDate('2026-06-15'));
  assert.equal(dailySeedForDate(lateLocal), dailySeedForDate('2026-06-15'));

  const dailyStr = getDailyChallenge('2026-06-15');
  const dailyEarly = getDailyChallenge(earlyLocal);
  const dailyLate = getDailyChallenge(lateLocal);
  assert.equal(dailyEarly.date, '2026-06-15');
  assert.equal(dailyLate.date, '2026-06-15');
  assert.equal(JSON.stringify(dailyEarly), JSON.stringify(dailyStr));
  assert.equal(JSON.stringify(dailyLate), JSON.stringify(dailyStr));

  // Deterministic UTC-shifted Date subclass proving local fields (not toISOString) govern daily seed in ANY TZ
  class UtcShiftedDate extends Date {
    constructor(localYear, localMonthZeroBased, localDay, fakeIso) {
      super(localYear, localMonthZeroBased, localDay, 0, 5, 0);
      this._fakeIso = fakeIso;
    }
    toISOString() {
      return this._fakeIso;
    }
  }

  // Case A: Positive UTC offset simulation (local 2026-06-15 00:05 while UTC is still 2026-06-14)
  const plusOffsetDate = new UtcShiftedDate(2026, 5, 15, '2026-06-14T18:35:00.000Z');
  assert.equal(plusOffsetDate.toISOString().slice(0, 10), '2026-06-14');
  assert.equal(formatLocalDate(plusOffsetDate), '2026-06-15');
  assert.equal(dailySeedForDate(plusOffsetDate), dailySeedForDate('2026-06-15'));
  assert.notEqual(dailySeedForDate(plusOffsetDate), dailySeedForDate('2026-06-14'));
  assert.equal(getDailyChallenge(plusOffsetDate).date, '2026-06-15');
  assert.equal(JSON.stringify(getDailyChallenge(plusOffsetDate)), JSON.stringify(dailyStr));

  // Case B: Negative UTC offset simulation (local 2026-06-15 23:55 while UTC is already 2026-06-16)
  const minusOffsetDate = new UtcShiftedDate(2026, 5, 15, '2026-06-16T04:55:00.000Z');
  assert.equal(minusOffsetDate.toISOString().slice(0, 10), '2026-06-16');
  assert.equal(formatLocalDate(minusOffsetDate), '2026-06-15');
  assert.equal(dailySeedForDate(minusOffsetDate), dailySeedForDate('2026-06-15'));
  assert.notEqual(dailySeedForDate(minusOffsetDate), dailySeedForDate('2026-06-16'));
  assert.equal(getDailyChallenge(minusOffsetDate).date, '2026-06-15');

  // Omitted / empty input defaults to today's local calendar date
  const todayLocal = formatLocalDate(new Date());
  assert.equal(dailySeedForDate(), dailySeedForDate(todayLocal));
  assert.equal(dailySeedForDate(''), dailySeedForDate(todayLocal));
  assert.equal(getDailyChallenge().date, todayLocal);
  assert.equal(JSON.stringify(getDailyChallenge()), JSON.stringify(getDailyChallenge(todayLocal)));

  // Invalid Date throws TypeError
  assert.throws(() => formatLocalDate(new Date('invalid')), TypeError);
});

// ---------------------------------------------------------------------------
// 10. Task ordering star thresholds strictly based on inversions
// ---------------------------------------------------------------------------

test('10. computeTopoStars & validateSolution enforce strict inversion-based star thresholds', () => {
  // Invalid inputs -> 0
  assert.equal(computeTopoStars(5, -1), 0);
  assert.equal(computeTopoStars(5, NaN), 0);
  assert.equal(computeTopoStars(NaN, 0), 0);
  assert.equal(computeTopoStars(5, Infinity), 0);

  // Exact threshold checks across N = 2..20
  for (let n = 2; n <= 20; n++) {
    const twoStarMax = Math.ceil(n / 4);
    assert.equal(computeTopoStars(n, 0), 3, `n=${n} inv=0 should be 3 stars`);
    for (let inv = 1; inv <= twoStarMax; inv++) {
      assert.equal(
        computeTopoStars(n, inv),
        2,
        `n=${n} inv=${inv} (<= ceil(${n}/4)=${twoStarMax}) should be 2 stars`
      );
    }
    assert.equal(
      computeTopoStars(n, twoStarMax + 1),
      1,
      `n=${n} inv=${twoStarMax + 1} (> ceil(${n}/4)=${twoStarMax}) should be 1 star`
    );
    assert.equal(computeTopoStars(n, twoStarMax + 5), 1);
  }

  // Verify validateSolution uses inversion count rather than ratio >= 0.90:
  // For N = 5, ceil(5/4) = 2: 2 inversions gives ratio = 5/7 = 0.714 < 0.90, yet MUST award 2 stars.
  const nodes = ['a', 'b', 'c', 'd', 'e'].map((id, i) => ({
    id,
    label: id.toUpperCase(),
    x: 100 + i * 120,
    y: 260,
  }));
  const edges = [
    { id: 'e0', from: 'b', to: 'c', weight: 1, capacity: 0, directed: true },
    { id: 'e1', from: 'c', to: 'd', weight: 1, capacity: 0, directed: true },
    { id: 'e2', from: 'd', to: 'e', weight: 1, capacity: 0, directed: true },
  ];
  const g = { type: 'topo-sort', nodes, edges };

  const r0 = validateSolution(g, ['a', 'b', 'c', 'd', 'e']);
  assert.equal(r0.valid, true);
  assert.equal(r0.stars, 3);
  assert.equal(r0.ratio, 1);

  const r1 = validateSolution(g, ['b', 'a', 'c', 'd', 'e']);
  assert.equal(r1.valid, true);
  assert.equal(r1.cost, 6);
  assert.ok(r1.ratio < 0.9);
  assert.equal(r1.stars, 2);

  const r2 = validateSolution(g, ['b', 'c', 'a', 'd', 'e']);
  assert.equal(r2.valid, true);
  assert.equal(r2.cost, 7);
  assert.ok(r2.ratio < 0.9);
  assert.equal(r2.stars, 2);

  const r3 = validateSolution(g, ['b', 'c', 'd', 'a', 'e']);
  assert.equal(r3.valid, true);
  assert.equal(r3.cost, 8);
  assert.equal(r3.stars, 1);
});

// ---------------------------------------------------------------------------
// 11. Every node count N in 5..14 can reach 2 stars on topo-sort
// ---------------------------------------------------------------------------

test('11. Every node count N = 5..14 can reach 2 stars on synthetic and generated topo-sort DAGs', () => {
  const EXPECTED_NS = [5, 6, 7, 8, 9, 10, 11, 12, 13, 14];

  // 11a. Synthetic/explicit DAGs for every N = 5..14 (0 -> 3★, 1..ceil(N/4) -> 2★, ceil(N/4)+1 -> 1★)
  for (const n of EXPECTED_NS) {
    const nodes = [];
    for (let i = 0; i < n; i++) {
      const id = `n${i}`;
      const label = String.fromCharCode(65 + i);
      nodes.push({ id, label, x: 80 + i * 45, y: 200 });
    }
    // n0 (A) is independent; n1 -> n2 -> ... -> n(n-1) forms a chain.
    // Canonical optOrder is [n0, n1, ..., n(n-1)], and moving n0 right by k slots gives k inversions.
    const edges = [];
    for (let i = 1; i < n - 1; i++) {
      edges.push({
        id: `e${i - 1}`,
        from: `n${i}`,
        to: `n${i + 1}`,
        weight: 1,
        capacity: 0,
        directed: true,
      });
    }
    const g = { type: 'topo-sort', nodes, edges };
    const solved = solvePuzzle(g);
    assert.equal(solved.valid, true);
    const optOrder = solved.solution.order;
    assert.deepEqual(
      optOrder,
      nodes.map((nd) => nd.id)
    );

    const twoStarMax = Math.ceil(n / 4);
    for (const inv of [1, twoStarMax]) {
      const order = [...optOrder.slice(1, 1 + inv), optOrder[0], ...optOrder.slice(1 + inv)];
      assert.equal(isValidTopoOrder(g, order), true);
      assert.equal(countInversionsRef(order, optOrder), inv);
      const res = validateSolution(g, order);
      assert.equal(res.valid, true);
      assert.equal(res.stars, 2, `Synthetic N=${n} inv=${inv} expected 2 stars`);
    }

    const overInv = twoStarMax + 1;
    const oneStarOrder = [
      ...optOrder.slice(1, 1 + overInv),
      optOrder[0],
      ...optOrder.slice(1 + overInv),
    ];
    assert.equal(isValidTopoOrder(g, oneStarOrder), true);
    assert.equal(countInversionsRef(oneStarOrder, optOrder), overInv);
    const oneRes = validateSolution(g, oneStarOrder);
    assert.equal(oneRes.valid, true);
    assert.equal(oneRes.stars, 1, `Synthetic N=${n} inv=${overInv} expected 1 star`);
  }

  // 11b. Generated topo-sort DAGs covering every N = 5..14
  const byN = new Map(EXPECTED_NS.map((n) => [n, []]));
  for (let d = 1; d <= 5; d++) {
    for (let i = 0; i < 60; i++) {
      const g = generatePuzzle('topo-sort', `topo-n-cov-d${d}-${i}`, d);
      const n = g.nodes.length;
      assert.ok(byN.has(n), `Unexpected generated node count ${n}`);
      if (byN.get(n).length < 5) {
        byN.get(n).push(g);
      }
    }
  }

  for (const n of EXPECTED_NS) {
    const graphs = byN.get(n);
    assert.ok(graphs.length >= 5, `Expected >= 5 generated topo-sort graphs for N=${n}, got ${graphs.length}`);

    for (const g of graphs) {
      const solved = solvePuzzle(g);
      assert.equal(solved.valid, true);
      const optOrder = solved.solution.order;
      const edgeSet = new Set(g.edges.map((e) => `${e.from}->${e.to}`));

      // Find an adjacent pair in optOrder with no dependency edge between them
      let swappedOrder = null;
      for (let i = 0; i < optOrder.length - 1; i++) {
        if (!edgeSet.has(`${optOrder[i]}->${optOrder[i + 1]}`)) {
          swappedOrder = optOrder.slice();
          [swappedOrder[i], swappedOrder[i + 1]] = [swappedOrder[i + 1], swappedOrder[i]];
          break;
        }
      }

      assert.ok(
        swappedOrder !== null,
        `Generated N=${n} topo-sort seed=${g.seed} lacks a swappable independent adjacent pair`
      );
      assert.equal(isValidTopoOrder(g, swappedOrder), true);
      assert.equal(countInversionsRef(swappedOrder, optOrder), 1);

      const res = validateSolution(g, swappedOrder);
      assert.equal(res.valid, true);
      assert.equal(res.cost, n + 1);
      assert.equal(res.stars, 2, `Generated N=${n} seed=${g.seed} failed to reach 2 stars`);
    }
  }
});

// ---------------------------------------------------------------------------
// 12. validatePuzzleSchema comprehensive valid & rejection tests
// ---------------------------------------------------------------------------

test('12. validatePuzzleSchema accepts valid graphs and rejects malformed/unsafe schemas', () => {
  // 12a. Valid graphs across all 4 types (including default coords and safe 32-char labels)
  {
    const sp = validatePuzzleSchema({
      type: 'shortest-path',
      title: '  Custom SP  ',
      start: 'a',
      target: 'b',
      nodes: [
        { id: 'a', label: '<script>window.x=1</script>' },
        { id: 'b', x: 800, y: 520 },
      ],
      edges: [{ id: 'e0', from: 'a', to: 'b', weight: 10000 }],
    });
    assert.equal(sp.ok, true);
    assert.equal(sp.error, null);
    assert.equal(sp.graph.title, 'Custom SP');
    assert.equal(sp.graph.nodes[0].label, '<script>window.x=1</script>');
    assert.equal(sp.graph.nodes[1].label, 'b');
    assert.ok(sp.graph.nodes[0].x >= 0 && sp.graph.nodes[0].x <= SVG_WIDTH);
    assert.ok(sp.graph.nodes[0].y >= 0 && sp.graph.nodes[0].y <= SVG_HEIGHT);
    assert.equal(sp.graph.edges[0].directed, false);

    const mst = validatePuzzleSchema({
      type: 'mst',
      nodes: [
        { id: 'n0', x: 0, y: 0 },
        { id: 'n1', x: 400, y: 260 },
      ],
      edges: [{ id: 'e0', from: 'n0', to: 'n1', weight: 1 }],
    });
    assert.equal(mst.ok, true);
    assert.equal(mst.graph.edges[0].directed, false);

    const topo = validatePuzzleSchema({
      type: 'topo-sort',
      nodes: [{ id: 'n0' }, { id: 'n1' }],
      edges: [{ id: 'e0', from: 'n0', to: 'n1' }],
    });
    assert.equal(topo.ok, true);
    assert.equal(topo.graph.edges[0].directed, true);

    const mf = validatePuzzleSchema({
      type: 'max-flow',
      source: 's',
      sink: 't',
      nodes: [{ id: 's' }, { id: 't' }],
      edges: [{ id: 'e0', from: 's', to: 't', capacity: 10000 }],
    });
    assert.equal(mf.ok, true);
    assert.equal(mf.graph.edges[0].directed, true);
    assert.equal(mf.graph.edges[0].capacity, 10000);
  }

  // Boundary max: 20 nodes and 120 edges accepted
  {
    const nodes = Array.from({ length: 20 }, (_, i) => ({ id: `n${i}`, x: 50 + i * 35, y: 200 }));
    const edges = [];
    for (let i = 0; i < 20 && edges.length < 120; i++) {
      for (let j = i + 1; j < 20 && edges.length < 120; j++) {
        edges.push({ id: `e${edges.length}`, from: `n${i}`, to: `n${j}`, weight: 5 });
      }
    }
    assert.equal(edges.length, 120);
    const maxOk = validatePuzzleSchema({ type: 'mst', nodes, edges });
    assert.equal(maxOk.ok, true, maxOk.error ?? '');
  }

  const assertRejected = (raw, label) => {
    const res = validatePuzzleSchema(raw);
    assert.equal(res.ok, false, `Expected rejection for: ${label}`);
    assert.equal(res.graph, null, `Expected null graph for: ${label}`);
    assert.ok(typeof res.error === 'string' && res.error.length > 0, `Expected error string for: ${label}`);
  };

  // 12b. Non-plain objects & invalid types
  assertRejected(null, 'null');
  assertRejected(undefined, 'undefined');
  assertRejected('shortest-path', 'string primitive');
  assertRejected(42, 'number primitive');
  assertRejected([], 'array');
  assertRejected(new Date(), 'Date instance');
  assertRejected(new Map(), 'Map instance');
  assertRejected({ nodes: [{ id: 'a' }, { id: 'b' }], edges: [] }, 'missing type');
  assertRejected({ type: 'invalid-algo', nodes: [{ id: 'a' }, { id: 'b' }], edges: [] }, 'unknown type');
  assertRejected({ type: 123, nodes: [{ id: 'a' }, { id: 'b' }], edges: [] }, 'numeric type');

  // 12c. Node count (<2 or >20), node shape, IDs, labels, coordinates
  assertRejected({ type: 'topo-sort', nodes: 'bad', edges: [] }, 'non-array nodes');
  assertRejected({ type: 'topo-sort', nodes: [], edges: [] }, '0 nodes');
  assertRejected({ type: 'topo-sort', nodes: [{ id: 'a' }], edges: [] }, '1 node (<2)');
  assertRejected(
    {
      type: 'topo-sort',
      nodes: Array.from({ length: 21 }, (_, i) => ({ id: `n${i}` })),
      edges: [],
    },
    '21 nodes (>20)'
  );
  assertRejected({ type: 'topo-sort', nodes: [null, { id: 'b' }], edges: [] }, 'null node');
  assertRejected({ type: 'topo-sort', nodes: [{ id: '' }, { id: 'b' }], edges: [] }, 'empty node id');
  assertRejected({ type: 'topo-sort', nodes: [{ id: '   ' }, { id: 'b' }], edges: [] }, 'whitespace node id');
  assertRejected({ type: 'topo-sort', nodes: [{ id: 1 }, { id: 'b' }], edges: [] }, 'numeric node id');
  assertRejected(
    { type: 'topo-sort', nodes: [{ id: 'a'.repeat(33) }, { id: 'b' }], edges: [] },
    'node id > 32 chars'
  );
  assertRejected(
    { type: 'topo-sort', nodes: [{ id: 'a' }, { id: 'a' }], edges: [] },
    'duplicate node id'
  );
  assertRejected(
    { type: 'topo-sort', nodes: [{ id: 'a', label: 42 }, { id: 'b' }], edges: [] },
    'non-string label'
  );
  assertRejected(
    { type: 'topo-sort', nodes: [{ id: 'a', label: 'x'.repeat(33) }, { id: 'b' }], edges: [] },
    'label > 32 chars'
  );
  assertRejected(
    { type: 'topo-sort', nodes: [{ id: 'a', x: -1, y: 100 }, { id: 'b' }], edges: [] },
    'negative x'
  );
  assertRejected(
    { type: 'topo-sort', nodes: [{ id: 'a', x: 801, y: 100 }, { id: 'b' }], edges: [] },
    'x > 800'
  );
  assertRejected(
    { type: 'topo-sort', nodes: [{ id: 'a', x: NaN, y: 100 }, { id: 'b' }], edges: [] },
    'NaN x'
  );
  assertRejected(
    { type: 'topo-sort', nodes: [{ id: 'a', x: 100, y: 521 }, { id: 'b' }], edges: [] },
    'y > 520'
  );
  assertRejected(
    { type: 'topo-sort', nodes: [{ id: 'a', x: 100, y: Infinity }, { id: 'b' }], edges: [] },
    'Infinity y'
  );

  // 12d. >120 edges, duplicate edge IDs, missing endpoints, self-loops, duplicate edges
  {
    const nodes = Array.from({ length: 20 }, (_, i) => ({ id: `n${i}` }));
    const tooManyEdges = [];
    for (let i = 0; i < 20 && tooManyEdges.length < 121; i++) {
      for (let j = i + 1; j < 20 && tooManyEdges.length < 121; j++) {
        tooManyEdges.push({ id: `e${tooManyEdges.length}`, from: `n${i}`, to: `n${j}` });
      }
    }
    assert.equal(tooManyEdges.length, 121);
    assertRejected({ type: 'topo-sort', nodes, edges: tooManyEdges }, '121 edges (>120)');
  }
  assertRejected(
    { type: 'topo-sort', nodes: [{ id: 'a' }, { id: 'b' }], edges: 'bad' },
    'non-array edges'
  );
  assertRejected(
    { type: 'topo-sort', nodes: [{ id: 'a' }, { id: 'b' }], edges: ['bad'] },
    'non-object edge'
  );
  assertRejected(
    {
      type: 'topo-sort',
      nodes: [{ id: 'a' }, { id: 'b' }],
      edges: [{ id: '', from: 'a', to: 'b' }],
    },
    'empty edge id'
  );
  assertRejected(
    {
      type: 'topo-sort',
      nodes: [{ id: 'a' }, { id: 'b' }, { id: 'c' }],
      edges: [
        { id: 'e0', from: 'a', to: 'b' },
        { id: 'e0', from: 'b', to: 'c' },
      ],
    },
    'duplicate edge id'
  );
  assertRejected(
    {
      type: 'topo-sort',
      nodes: [{ id: 'a' }, { id: 'b' }],
      edges: [{ id: 'e0', from: 'missing', to: 'b' }],
    },
    'missing from endpoint'
  );
  assertRejected(
    {
      type: 'topo-sort',
      nodes: [{ id: 'a' }, { id: 'b' }],
      edges: [{ id: 'e0', from: 'a', to: 'missing' }],
    },
    'missing to endpoint'
  );
  assertRejected(
    {
      type: 'topo-sort',
      nodes: [{ id: 'a' }, { id: 'b' }],
      edges: [{ id: 'e0', from: 'a', to: 'a' }],
    },
    'self-loop'
  );
  assertRejected(
    {
      type: 'mst',
      nodes: [{ id: 'a' }, { id: 'b' }],
      edges: [
        { id: 'e0', from: 'a', to: 'b', weight: 2 },
        { id: 'e1', from: 'b', to: 'a', weight: 3 },
      ],
    },
    'duplicate undirected edge'
  );
  assertRejected(
    {
      type: 'topo-sort',
      nodes: [{ id: 'a' }, { id: 'b' }],
      edges: [
        { id: 'e0', from: 'a', to: 'b' },
        { id: 'e1', from: 'a', to: 'b' },
      ],
    },
    'duplicate directed edge'
  );

  // 12e. Negative / NaN / zero / float / too-large weights & capacities
  for (const badWeight of [undefined, null, '5', 0, -3, NaN, Infinity, 10001]) {
    assertRejected(
      {
        type: 'shortest-path',
        start: 'a',
        target: 'b',
        nodes: [{ id: 'a' }, { id: 'b' }],
        edges: [{ id: 'e0', from: 'a', to: 'b', weight: badWeight }],
      },
      `bad shortest-path weight=${String(badWeight)}`
    );
    assertRejected(
      {
        type: 'mst',
        nodes: [{ id: 'a' }, { id: 'b' }],
        edges: [{ id: 'e0', from: 'a', to: 'b', weight: badWeight }],
      },
      `bad mst weight=${String(badWeight)}`
    );
  }
  for (const badCap of [undefined, null, '5', 0, -1, NaN, Infinity, 3.5, 10001]) {
    assertRejected(
      {
        type: 'max-flow',
        source: 's',
        sink: 't',
        nodes: [{ id: 's' }, { id: 't' }],
        edges: [{ id: 'e0', from: 's', to: 't', capacity: badCap }],
      },
      `bad max-flow capacity=${String(badCap)}`
    );
  }

  // 12f. Missing/unknown/equal start/target or source/sink
  assertRejected(
    {
      type: 'shortest-path',
      target: 'b',
      nodes: [{ id: 'a' }, { id: 'b' }],
      edges: [{ id: 'e0', from: 'a', to: 'b', weight: 2 }],
    },
    'shortest-path missing start'
  );
  assertRejected(
    {
      type: 'shortest-path',
      start: 'a',
      target: 'nope',
      nodes: [{ id: 'a' }, { id: 'b' }],
      edges: [{ id: 'e0', from: 'a', to: 'b', weight: 2 }],
    },
    'shortest-path unknown target'
  );
  assertRejected(
    {
      type: 'shortest-path',
      start: 'a',
      target: 'a',
      nodes: [{ id: 'a' }, { id: 'b' }],
      edges: [{ id: 'e0', from: 'a', to: 'b', weight: 2 }],
    },
    'shortest-path start === target'
  );
  assertRejected(
    {
      type: 'max-flow',
      sink: 't',
      nodes: [{ id: 's' }, { id: 't' }],
      edges: [{ id: 'e0', from: 's', to: 't', capacity: 5 }],
    },
    'max-flow missing source'
  );
  assertRejected(
    {
      type: 'max-flow',
      source: 's',
      sink: 'nope',
      nodes: [{ id: 's' }, { id: 't' }],
      edges: [{ id: 'e0', from: 's', to: 't', capacity: 5 }],
    },
    'max-flow unknown sink'
  );
  assertRejected(
    {
      type: 'max-flow',
      source: 's',
      sink: 's',
      nodes: [{ id: 's' }, { id: 't' }],
      edges: [{ id: 'e0', from: 's', to: 't', capacity: 5 }],
    },
    'max-flow source === sink'
  );

  // 12g. Cyclic topo-sort, disconnected MST, and unreachable shortest-path / max-flow
  assertRejected(
    {
      type: 'topo-sort',
      nodes: [{ id: 'a' }, { id: 'b' }],
      edges: [
        { id: 'e0', from: 'a', to: 'b' },
        { id: 'e1', from: 'b', to: 'a' },
      ],
    },
    '2-node cyclic topo-sort'
  );
  assertRejected(
    {
      type: 'topo-sort',
      nodes: [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }],
      edges: [
        { id: 'e0', from: 'a', to: 'b' },
        { id: 'e1', from: 'b', to: 'c' },
        { id: 'e2', from: 'c', to: 'a' },
        { id: 'e3', from: 'c', to: 'd' },
      ],
    },
    '3-node cyclic topo-sort'
  );
  assertRejected(
    {
      type: 'mst',
      nodes: [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }],
      edges: [
        { id: 'e0', from: 'a', to: 'b', weight: 2 },
        { id: 'e1', from: 'c', to: 'd', weight: 3 },
      ],
    },
    'disconnected mst'
  );
  assertRejected(
    {
      type: 'shortest-path',
      start: 'a',
      target: 'c',
      nodes: [{ id: 'a' }, { id: 'b' }, { id: 'c' }],
      edges: [{ id: 'e0', from: 'a', to: 'b', weight: 2 }],
    },
    'unreachable shortest-path target'
  );
  assertRejected(
    {
      type: 'max-flow',
      source: 's',
      sink: 't',
      nodes: [{ id: 's' }, { id: 't' }],
      edges: [{ id: 'e0', from: 't', to: 's', capacity: 5 }],
    },
    'unreachable max-flow sink (reversed edge)'
  );
});

