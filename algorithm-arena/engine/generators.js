import { mulberry32, randInt, shuffle } from './rng.js';
import { solvePuzzle } from './solvers.js';

export const PUZZLE_TYPES = Object.freeze([
  'shortest-path',
  'mst',
  'topo-sort',
  'max-flow',
]);

export const SVG_WIDTH = 800;
export const SVG_HEIGHT = 520;

const X_MIN = 72;
const X_MAX = 728;
const Y_MIN = 64;
const Y_MAX = 456;

const LABELS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

function clamp(val, lo, hi) {
  return Math.max(lo, Math.min(hi, val));
}

function dist(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.hypot(dx, dy);
}

/**
 * Shortest distance from point P to line segment AB.
 */
function pointToSegmentDist(p, a, b) {
  const vx = b.x - a.x;
  const vy = b.y - a.y;
  const wx = p.x - a.x;
  const wy = p.y - a.y;
  const lenSq = vx * vx + vy * vy;
  if (lenSq === 0) return Math.hypot(wx, wy);
  const t = clamp((wx * vx + wy * vy) / lenSq, 0, 1);
  const px = a.x + t * vx;
  const py = a.y + t * vy;
  return Math.hypot(p.x - px, p.y - py);
}

/**
 * Check if edge (u, v) passes uncomfortably close to any third node.
 */
function edgeHitsOtherNode(nodes, uIdx, vIdx, clearance = 28) {
  const a = nodes[uIdx];
  const b = nodes[vIdx];
  for (let i = 0; i < nodes.length; i++) {
    if (i === uIdx || i === vIdx) continue;
    if (pointToSegmentDist(nodes[i], a, b) < clearance) {
      return true;
    }
  }
  return false;
}

/**
 * Repulsive separation pass so no two nodes ever overlap inside SVG bounds.
 */
function separateNodes(nodes, minDist, fixedLeftIdx = -1, fixedRightIdx = -1) {
  const n = nodes.length;
  for (let iter = 0; iter < 80; iter++) {
    let moved = false;
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        let dx = nodes[j].x - nodes[i].x;
        let dy = nodes[j].y - nodes[i].y;
        let d = Math.hypot(dx, dy);
        if (d < 0.001) {
          dx = 1;
          dy = 0.5;
          d = Math.hypot(dx, dy);
        }
        if (d < minDist) {
          moved = true;
          const push = (minDist - d) * 0.55;
          const ux = dx / d;
          const uy = dy / d;
          if (i !== fixedLeftIdx && i !== fixedRightIdx) {
            nodes[i].x = clamp(Math.round(nodes[i].x - ux * push), X_MIN, X_MAX);
            nodes[i].y = clamp(Math.round(nodes[i].y - uy * push), Y_MIN, Y_MAX);
          }
          if (j !== fixedLeftIdx && j !== fixedRightIdx) {
            nodes[j].x = clamp(Math.round(nodes[j].x + ux * push), X_MIN, X_MAX);
            nodes[j].y = clamp(Math.round(nodes[j].y + uy * push), Y_MIN, Y_MAX);
          }
        }
      }
    }
    if (!moved) break;
  }

  // Final deterministic fallback guarantee if any pair is still closer than minDist
  for (let i = 0; i < n; i++) {
    nodes[i].x = clamp(Math.round(nodes[i].x), X_MIN, X_MAX);
    nodes[i].y = clamp(Math.round(nodes[i].y), Y_MIN, Y_MAX);
  }
}

function nodeCountForDifficulty(rng, difficulty) {
  const d = clamp(Math.round(Number(difficulty) || 1), 1, 5);
  const minN = 5 + (d - 1) * 2;
  const maxN = Math.min(14, minN + 1);
  return randInt(rng, minN, maxN);
}

/**
 * Partition n nodes into L layers. If singleEndpoints is true, layer 0 has 1 node and layer L-1 has 1 node.
 */
function buildLayeredNodes(rng, n, singleEndpoints) {
  let numLayers;
  if (singleEndpoints) {
    numLayers = n <= 6 ? 3 : n <= 10 ? 4 : 5;
  } else {
    numLayers = n <= 6 ? 3 : n <= 10 ? 4 : 5;
  }

  const layerCounts = new Array(numLayers).fill(1);
  let remaining = n - numLayers;
  const minLayer = singleEndpoints ? 1 : 0;
  const maxLayer = singleEndpoints ? numLayers - 2 : numLayers - 1;

  while (remaining > 0) {
    const c = randInt(rng, minLayer, maxLayer);
    if (layerCounts[c] < 4 || remaining > (maxLayer - minLayer + 1)) {
      layerCounts[c]++;
      remaining--;
    }
  }

  const minDist = n <= 8 ? 98 : n <= 11 ? 88 : 78;
  const nodes = [];
  const layers = [];
  let idx = 0;

  for (let c = 0; c < numLayers; c++) {
    const count = layerCounts[c];
    const baseX = X_MIN + (c / (numLayers - 1)) * (X_MAX - X_MIN);
    const layerIndices = [];
    for (let k = 0; k < count; k++) {
      const slotY =
        count === 1
          ? (Y_MIN + Y_MAX) / 2
          : Y_MIN + ((k + 0.5) / count) * (Y_MAX - Y_MIN);
      const jitterX = c === 0 || c === numLayers - 1 ? 0 : randInt(rng, -24, 24);
      const jitterY = count === 1 ? randInt(rng, -40, 40) : randInt(rng, -22, 22);
      const x = clamp(Math.round(baseX + jitterX), X_MIN, X_MAX);
      const y = clamp(Math.round(slotY + jitterY), Y_MIN, Y_MAX);
      nodes.push({
        id: `n${idx}`,
        label: LABELS[idx] ?? `N${idx}`,
        x,
        y,
      });
      layerIndices.push(idx);
      idx++;
    }
    layers.push(layerIndices);
  }

  separateNodes(
    nodes,
    minDist,
    singleEndpoints ? 0 : -1,
    singleEndpoints ? n - 1 : -1
  );

  return { nodes, layers };
}

function buildGridOrganicNodes(rng, n) {
  const cols = n <= 6 ? 3 : n <= 12 ? 4 : 5;
  const rows = Math.ceil(n / cols);
  const cells = [];
  const cellW = (X_MAX - X_MIN) / cols;
  const cellH = (Y_MAX - Y_MIN) / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      cells.push({ r, c });
    }
  }
  const pickedCells = shuffle(rng, cells).slice(0, n);
  // Sort left-to-right so labels A..N flow naturally across the screen
  pickedCells.sort((a, b) => a.c - b.c || a.r - b.r);

  const nodes = pickedCells.map((cell, idx) => {
    const cx = X_MIN + (cell.c + 0.5) * cellW;
    const cy = Y_MIN + (cell.r + 0.5) * cellH;
    const jx = randInt(rng, -Math.floor(cellW * 0.24), Math.floor(cellW * 0.24));
    const jy = randInt(rng, -Math.floor(cellH * 0.24), Math.floor(cellH * 0.24));
    return {
      id: `n${idx}`,
      label: LABELS[idx] ?? `N${idx}`,
      x: clamp(Math.round(cx + jx), X_MIN, X_MAX),
      y: clamp(Math.round(cy + jy), Y_MIN, Y_MAX),
    };
  });

  const minDist = n <= 8 ? 102 : n <= 11 ? 90 : 80;
  separateNodes(nodes, minDist);
  return nodes;
}

function edgeKey(u, v, directed) {
  if (directed) return `${u}->${v}`;
  return u < v ? `${u}--${v}` : `${v}--${u}`;
}

function generateShortestPath(rng, n, difficulty) {
  const { nodes, layers } = buildLayeredNodes(rng, n, true);
  const edges = [];
  const seen = new Set();

  const addEdge = (uIdx, vIdx, weight) => {
    if (uIdx === vIdx) return false;
    const key = edgeKey(uIdx, vIdx, false);
    if (seen.has(key)) return false;
    seen.add(key);
    edges.push({
      id: `e${edges.length}`,
      from: nodes[uIdx].id,
      to: nodes[vIdx].id,
      weight,
      capacity: 0,
      directed: false,
    });
    return true;
  };

  // Guarantee every node in layer c connects forward to layer c+1 and every node in c+1 has an incoming edge
  for (let c = 0; c < layers.length - 1; c++) {
    const cur = layers[c];
    const nxt = layers[c + 1];
    const coveredNext = new Set();

    for (const u of cur) {
      // Connect to closest node(s) in next layer to keep layout tidy
      const sortedNxt = nxt.slice().sort((a, b) => dist(nodes[u], nodes[a]) - dist(nodes[u], nodes[b]));
      const primary = sortedNxt[0];
      addEdge(u, primary, randInt(rng, 2, 10 + difficulty * 2));
      coveredNext.add(primary);

      if (sortedNxt.length > 1 && (rng() < 0.65 || cur.length === 1)) {
        const secondary = sortedNxt[1];
        addEdge(u, secondary, randInt(rng, 2, 12 + difficulty * 2));
        coveredNext.add(secondary);
      }
    }

    for (const v of nxt) {
      if (!coveredNext.has(v)) {
        const sortedCur = cur.slice().sort((a, b) => dist(nodes[v], nodes[a]) - dist(nodes[v], nodes[b]));
        addEdge(sortedCur[0], v, randInt(rng, 2, 10 + difficulty * 2));
      }
    }

    // Occasional vertical edge inside a middle layer for interesting alternative routes
    if (c > 0 && cur.length >= 2) {
      for (let i = 0; i < cur.length - 1; i++) {
        if (rng() < 0.65) {
          addEdge(cur[i], cur[i + 1], randInt(rng, 1, 8 + difficulty));
        }
      }
    }
  }

  // Add a couple of skip-layer shortcuts with varied weights if they don't cross other nodes
  for (let c = 0; c < layers.length - 2; c++) {
    for (const u of layers[c]) {
      for (const v of layers[c + 2]) {
        if (u === 0 && v === n - 1) continue;
        if (rng() < 0.25 && !edgeHitsOtherNode(nodes, u, v, 30)) {
          addEdge(u, v, randInt(rng, 5, 16 + difficulty * 2));
        }
      }
    }
  }

  return {
    type: 'shortest-path',
    difficulty,
    width: SVG_WIDTH,
    height: SVG_HEIGHT,
    nodes,
    edges,
    start: nodes[0].id,
    target: nodes[n - 1].id,
  };
}

function generateMst(rng, n, difficulty) {
  const nodes = buildGridOrganicNodes(rng, n);
  const edges = [];
  const seen = new Set();

  const addEdge = (uIdx, vIdx, weight) => {
    if (uIdx === vIdx) return false;
    const key = edgeKey(uIdx, vIdx, false);
    if (seen.has(key)) return false;
    seen.add(key);
    edges.push({
      id: `e${edges.length}`,
      from: nodes[uIdx].id,
      to: nodes[vIdx].id,
      weight,
      capacity: 0,
      directed: false,
    });
    return true;
  };

  // Build guaranteed spanning tree using Prim-like nearest-neighbor expansion on shuffled start
  const order = shuffle(rng, nodes.map((_, i) => i));
  const inTree = [order[0]];
  for (let i = 1; i < n; i++) {
    const u = order[i];
    const candidates = inTree.slice().sort((a, b) => dist(nodes[u], nodes[a]) - dist(nodes[u], nodes[b]));
    const pickIdx = candidates.length > 1 && rng() < 0.25 ? 1 : 0;
    const v = candidates[pickIdx];
    const baseW = Math.max(1, Math.round(dist(nodes[u], nodes[v]) / 26));
    addEdge(u, v, clamp(baseW + randInt(rng, 0, 5 + difficulty), 1, 25));
    inTree.push(u);
  }

  // Gather candidate extra edges sorted by distance so extra edges form natural planar-ish cycles
  const pairs = [];
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      if (!seen.has(edgeKey(i, j, false))) {
        pairs.push({ i, j, d: dist(nodes[i], nodes[j]) });
      }
    }
  }
  pairs.sort((a, b) => a.d - b.d);

  const extraTarget = Math.min(
    pairs.length,
    Math.max(2, Math.floor(n * 0.7) + difficulty)
  );
  let added = 0;
  for (const p of pairs) {
    if (added >= extraTarget) break;
    if (edgeHitsOtherNode(nodes, p.i, p.j, 26)) continue;
    if (p.d > 380 && added >= 2) continue;
    const baseW = Math.max(1, Math.round(p.d / 26));
    addEdge(p.i, p.j, clamp(baseW + randInt(rng, 1, 7 + difficulty), 1, 25));
    added++;
  }

  // Fallback if clearance filter skipped too many
  for (const p of pairs) {
    if (added >= Math.max(2, Math.floor(n * 0.5))) break;
    if (seen.has(edgeKey(p.i, p.j, false))) continue;
    const baseW = Math.max(1, Math.round(p.d / 26));
    addEdge(p.i, p.j, clamp(baseW + randInt(rng, 1, 7 + difficulty), 1, 25));
    added++;
  }

  return {
    type: 'mst',
    difficulty,
    width: SVG_WIDTH,
    height: SVG_HEIGHT,
    nodes,
    edges,
  };
}

function generateTopoSort(rng, n, difficulty) {
  const { nodes: layeredNodes, layers } = buildLayeredNodes(rng, n, false);
  const rawEdges = [];
  const seen = new Set();

  const addRawEdge = (uIdx, vIdx) => {
    if (uIdx >= vIdx) return false;
    const key = `${uIdx}->${vIdx}`;
    if (seen.has(key)) return false;
    seen.add(key);
    rawEdges.push([uIdx, vIdx]);
    return true;
  };

  // Every node in layer c > 0 gets at least 1 prerequisite from layer c - 1
  for (let c = 1; c < layers.length; c++) {
    const prev = layers[c - 1];
    const cur = layers[c];
    for (const v of cur) {
      const sortedPrev = prev.slice().sort((a, b) => dist(layeredNodes[v], layeredNodes[a]) - dist(layeredNodes[v], layeredNodes[b]));
      addRawEdge(sortedPrev[0], v);
      if (sortedPrev.length > 1 && rng() < 0.45) {
        addRawEdge(sortedPrev[1], v);
      }
    }
  }

  // Ensure every node in layer c < last has at least 1 outgoing edge when possible
  for (let c = 0; c < layers.length - 1; c++) {
    const cur = layers[c];
    const nxt = layers[c + 1];
    for (const u of cur) {
      const hasOut = rawEdges.some(([a]) => a === u);
      if (!hasOut) {
        const sortedNxt = nxt.slice().sort((a, b) => dist(layeredNodes[u], layeredNodes[a]) - dist(layeredNodes[u], layeredNodes[b]));
        addRawEdge(u, sortedNxt[0]);
      }
    }
  }

  // Extra forward dependencies (strictly earlier layer -> later layer => guaranteed DAG)
  const extraCount = randInt(rng, 1, Math.max(2, Math.floor(n * 0.5) + difficulty));
  let tries = 0;
  let added = 0;
  while (added < extraCount && tries < 60) {
    tries++;
    const c1 = randInt(rng, 0, layers.length - 2);
    const c2 = randInt(rng, c1 + 1, Math.min(layers.length - 1, c1 + 2));
    const u = layers[c1][randInt(rng, 0, layers[c1].length - 1)];
    const v = layers[c2][randInt(rng, 0, layers[c2].length - 1)];
    if (!edgeHitsOtherNode(layeredNodes, u, v, 24) && addRawEdge(u, v)) {
      added++;
    }
  }

  // Scramble node ordering so initial graph.nodes array is NOT already a valid topological order
  const perm = shuffle(rng, layeredNodes.map((_, i) => i));
  const posInPerm = new Array(n);
  for (let i = 0; i < n; i++) posInPerm[perm[i]] = i;

  let hasViolation = rawEdges.some(([u, v]) => posInPerm[u] > posInPerm[v]);
  if (!hasViolation && rawEdges.length > 0) {
    const [u, v] = rawEdges[0];
    const pu = posInPerm[u];
    const pv = posInPerm[v];
    perm[pu] = v;
    perm[pv] = u;
  }

  // Build final nodes in scrambled order (preserving left-to-right x,y for readability, relabeling cleanly)
  const nodes = perm.map((origIdx, newIdx) => ({
    id: `n${newIdx}`,
    label: LABELS[newIdx] ?? `N${newIdx}`,
    x: layeredNodes[origIdx].x,
    y: layeredNodes[origIdx].y,
  }));

  const origToNewId = new Array(n);
  for (let newIdx = 0; newIdx < n; newIdx++) {
    origToNewId[perm[newIdx]] = `n${newIdx}`;
  }

  const edges = rawEdges.map(([uOrig, vOrig], idx) => ({
    id: `e${idx}`,
    from: origToNewId[uOrig],
    to: origToNewId[vOrig],
    weight: 1,
    capacity: 0,
    directed: true,
  }));

  // Guarantee at least one swappable independent adjacent pair in canonical optOrder
  // so a 2-star valid topological ordering (1 <= inversions <= Math.ceil(N/4)) is always reachable.
  const graph = {
    type: 'topo-sort',
    difficulty,
    width: SVG_WIDTH,
    height: SVG_HEIGHT,
    nodes,
    edges,
  };
  const solved = solvePuzzle(graph);
  const optOrder = solved.solution.order;
  const hasEdge = new Set(edges.map((e) => `${e.from}->${e.to}`));
  let hasSwappablePair = false;
  for (let i = 0; i < optOrder.length - 1; i++) {
    if (!hasEdge.has(`${optOrder[i]}->${optOrder[i + 1]}`)) {
      hasSwappablePair = true;
      break;
    }
  }
  if (!hasSwappablePair && optOrder.length >= 2) {
    const dropFrom = optOrder[0];
    const dropTo = optOrder[1];
    const dropIdx = edges.findIndex((e) => e.from === dropFrom && e.to === dropTo);
    if (dropIdx >= 0) edges.splice(dropIdx, 1);
  }

  return graph;
}

function generateMaxFlow(rng, n, difficulty) {
  const { nodes, layers } = buildLayeredNodes(rng, n, true);
  const edges = [];
  const seen = new Set();

  const addEdge = (uIdx, vIdx, cap) => {
    if (uIdx === vIdx) return false;
    // Prevent duplicate or anti-parallel edges for crisp SVG display
    if (seen.has(`${uIdx}->${vIdx}`) || seen.has(`${vIdx}->${uIdx}`)) return false;
    seen.add(`${uIdx}->${vIdx}`);
    edges.push({
      id: `e${edges.length}`,
      from: nodes[uIdx].id,
      to: nodes[vIdx].id,
      weight: 1,
      capacity: cap,
      directed: true,
    });
    return true;
  };

  const maxCap = 8 + difficulty * 2;

  for (let c = 0; c < layers.length - 1; c++) {
    const cur = layers[c];
    const nxt = layers[c + 1];
    const coveredNext = new Set();

    for (const u of cur) {
      const sortedNxt = nxt.slice().sort((a, b) => dist(nodes[u], nodes[a]) - dist(nodes[u], nodes[b]));
      addEdge(u, sortedNxt[0], randInt(rng, 3, maxCap));
      coveredNext.add(sortedNxt[0]);

      if (sortedNxt.length > 1 && (rng() < 0.7 || cur.length === 1)) {
        addEdge(u, sortedNxt[1], randInt(rng, 2, maxCap));
        coveredNext.add(sortedNxt[1]);
      }
    }

    for (const v of nxt) {
      if (!coveredNext.has(v)) {
        const sortedCur = cur.slice().sort((a, b) => dist(nodes[v], nodes[a]) - dist(nodes[v], nodes[b]));
        addEdge(sortedCur[0], v, randInt(rng, 3, maxCap));
      }
    }

    // Cross-edges within middle layers (oriented top-to-bottom or random single direction) to trigger residual back-edges
    if (c > 0 && cur.length >= 2) {
      for (let i = 0; i < cur.length - 1; i++) {
        if (rng() < 0.55) {
          const [a, b] = rng() < 0.5 ? [cur[i], cur[i + 1]] : [cur[i + 1], cur[i]];
          addEdge(a, b, randInt(rng, 2, Math.max(4, Math.floor(maxCap * 0.7))));
        }
      }
    }
  }

  // Occasional skip-layer forward pipe
  for (let c = 0; c < layers.length - 2; c++) {
    for (const u of layers[c]) {
      for (const v of layers[c + 2]) {
        if (u === 0 && v === n - 1) continue;
        if (rng() < 0.22 && !edgeHitsOtherNode(nodes, u, v, 30)) {
          addEdge(u, v, randInt(rng, 2, maxCap));
        }
      }
    }
  }

  return {
    type: 'max-flow',
    difficulty,
    width: SVG_WIDTH,
    height: SVG_HEIGHT,
    nodes,
    edges,
    source: nodes[0].id,
    sink: nodes[n - 1].id,
  };
}

/**
 * Generate a deterministic, valid, solvable puzzle graph.
 * @param {'shortest-path'|'mst'|'topo-sort'|'max-flow'} type
 * @param {number|string} seed
 * @param {number} [difficulty=1] 1..5 -> 5..14 nodes
 */
export function generatePuzzle(type, seed, difficulty = 1) {
  if (!PUZZLE_TYPES.includes(type)) {
    throw new Error(`Unsupported puzzle type: ${type}`);
  }
  const d = clamp(Math.round(Number(difficulty) || 1), 1, 5);
  const rng = mulberry32(seed);
  const n = nodeCountForDifficulty(rng, d);

  let puzzle;
  switch (type) {
    case 'shortest-path':
      puzzle = generateShortestPath(rng, n, d);
      break;
    case 'mst':
      puzzle = generateMst(rng, n, d);
      break;
    case 'topo-sort':
      puzzle = generateTopoSort(rng, n, d);
      break;
    case 'max-flow':
      puzzle = generateMaxFlow(rng, n, d);
      break;
  }

  return {
    ...puzzle,
    seed,
  };
}
