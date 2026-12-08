/**
 * Pure-JS reference solvers with rich step-by-step replay metadata.
 * Zero DOM access.
 */

function nodeLabelMap(graph) {
  const map = new Map();
  for (const node of graph.nodes) {
    map.set(node.id, node.label ?? node.id);
  }
  return map;
}

function makeStep(index, type, caption, fields = {}) {
  const activeNodes = fields.activeNodes ?? (fields.activeNode ? [fields.activeNode] : []);
  return {
    index,
    type,
    caption,
    activeNode: fields.activeNode ?? activeNodes[0] ?? null,
    activeNodes,
    visitedNodes: fields.visitedNodes ?? [],
    frontierNodes: fields.frontierNodes ?? [],
    activeEdges: fields.activeEdges ?? [],
    acceptedEdges: fields.acceptedEdges ?? fields.selectedEdges ?? [],
    selectedEdges: fields.selectedEdges ?? fields.acceptedEdges ?? [],
    rejectedEdges: fields.rejectedEdges ?? [],
    path: fields.path ?? [],
    queue: fields.queue ?? [],
    order: fields.order ?? [],
    flows: fields.flows ?? null,
    totalFlow: fields.totalFlow ?? null,
    totalCost: fields.totalCost ?? null,
    distances: fields.distances ?? null,
  };
}

/**
 * Dijkstra's shortest-path solver.
 */
function solveShortestPath(graph) {
  const labels = nodeLabelMap(graph);
  const { nodes, edges, start, target } = graph;
  const adj = new Map();
  for (const node of nodes) adj.set(node.id, []);

  for (const edge of edges) {
    if (adj.has(edge.from) && adj.has(edge.to)) {
      adj.get(edge.from).push({ to: edge.to, edge });
      if (!edge.directed) {
        adj.get(edge.to).push({ to: edge.from, edge });
      }
    }
  }
  for (const list of adj.values()) {
    list.sort((a, b) => a.to.localeCompare(b.to) || a.edge.id.localeCompare(b.edge.id));
  }

  const dist = new Map();
  const prevNode = new Map();
  const prevEdge = new Map();
  const visited = new Set();

  for (const node of nodes) {
    dist.set(node.id, node.id === start ? 0 : Infinity);
  }

  const distSnapshot = () => {
    const out = {};
    for (const [k, v] of dist) out[k] = Number.isFinite(v) ? v : null;
    return out;
  };

  const steps = [];
  steps.push(
    makeStep(
      steps.length,
      'init',
      `Initialize Dijkstra at start ${labels.get(start) ?? start} (distance 0); all other nodes begin at ∞.`,
      {
        activeNode: start,
        frontierNodes: [start],
        queue: [start],
        distances: distSnapshot(),
        totalCost: 0,
      }
    )
  );

  while (visited.size < nodes.length) {
    let u = null;
    let bestD = Infinity;
    for (const node of nodes) {
      if (visited.has(node.id)) continue;
      const d = dist.get(node.id);
      if (d < bestD) {
        bestD = d;
        u = node.id;
      }
    }
    if (u === null || !Number.isFinite(bestD)) break;

    visited.add(u);
    const frontier = nodes
      .filter((n) => !visited.has(n.id) && Number.isFinite(dist.get(n.id)))
      .map((n) => n.id);

    const settledEdge = prevEdge.get(u);
    steps.push(
      makeStep(
        steps.length,
        'visit',
        `Pop closest unsettled node ${labels.get(u) ?? u} (distance ${bestD}) from the priority queue.`,
        {
          activeNode: u,
          visitedNodes: Array.from(visited),
          frontierNodes: frontier,
          queue: frontier,
          activeEdges: settledEdge ? [settledEdge] : [],
          acceptedEdges: Array.from(prevEdge.values()),
          distances: distSnapshot(),
          totalCost: bestD,
        }
      )
    );

    if (u === target) break;

    for (const { to: v, edge } of adj.get(u) ?? []) {
      if (visited.has(v)) continue;
      const cand = bestD + edge.weight;
      const cur = dist.get(v);
      const uLbl = labels.get(u) ?? u;
      const vLbl = labels.get(v) ?? v;

      if (cand < cur) {
        const curText = Number.isFinite(cur) ? String(cur) : '∞';
        dist.set(v, cand);
        prevNode.set(v, u);
        prevEdge.set(v, edge.id);
        const newFrontier = nodes
          .filter((n) => !visited.has(n.id) && Number.isFinite(dist.get(n.id)))
          .map((n) => n.id);
        steps.push(
          makeStep(
            steps.length,
            'relax',
            `Relax ${uLbl} → ${vLbl} (weight ${edge.weight}): new distance ${cand} beats ${curText}.`,
            {
              activeNodes: [u, v],
              visitedNodes: Array.from(visited),
              frontierNodes: newFrontier,
              queue: newFrontier,
              activeEdges: [edge.id],
              acceptedEdges: Array.from(prevEdge.values()),
              distances: distSnapshot(),
              totalCost: cand,
            }
          )
        );
      } else {
        steps.push(
          makeStep(
            steps.length,
            'skip',
            `Keep ${vLbl} at ${cur}: path via ${uLbl} costs ${cand}, which does not improve it.`,
            {
              activeNodes: [u, v],
              visitedNodes: Array.from(visited),
              frontierNodes: frontier,
              queue: frontier,
              activeEdges: [edge.id],
              acceptedEdges: Array.from(prevEdge.values()),
              rejectedEdges: [edge.id],
              distances: distSnapshot(),
            }
          )
        );
      }
    }
  }

  const optimalCost = dist.get(target);
  if (!Number.isFinite(optimalCost)) {
    return {
      valid: false,
      optimalCost: Infinity,
      solution: { path: [], edgeIds: [] },
      steps,
      reason: 'Target is unreachable from start',
    };
  }

  const path = [];
  const edgeIds = [];
  let cur = target;
  while (cur !== undefined) {
    path.push(cur);
    if (cur === start) break;
    const eId = prevEdge.get(cur);
    if (eId) edgeIds.push(eId);
    cur = prevNode.get(cur);
  }
  path.reverse();
  edgeIds.reverse();

  const pathStr = path.map((id) => labels.get(id) ?? id).join(' → ');
  steps.push(
    makeStep(
      steps.length,
      'done',
      `Reached target ${labels.get(target) ?? target} with optimal cost ${optimalCost} via ${pathStr}.`,
      {
        activeNode: target,
        visitedNodes: path.slice(),
        acceptedEdges: edgeIds.slice(),
        path: path.slice(),
        distances: distSnapshot(),
        totalCost: optimalCost,
      }
    )
  );

  return {
    valid: true,
    optimalCost,
    solution: { path, edgeIds },
    steps,
  };
}

/**
 * Kruskal's Minimum Spanning Tree solver.
 */
function solveMst(graph) {
  const labels = nodeLabelMap(graph);
  const { nodes, edges } = graph;
  const parent = new Map();
  const rank = new Map();
  for (const node of nodes) {
    parent.set(node.id, node.id);
    rank.set(node.id, 0);
  }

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
    const rankA = rank.get(ra);
    const rankB = rank.get(rb);
    if (rankA < rankB) {
      parent.set(ra, rb);
    } else if (rankA > rankB) {
      parent.set(rb, ra);
    } else {
      parent.set(rb, ra);
      rank.set(ra, rankA + 1);
    }
    return true;
  };

  const sortedEdges = edges
    .slice()
    .sort((a, b) => a.weight - b.weight || a.id.localeCompare(b.id));

  const selectedEdgeIds = [];
  const rejectedEdges = [];
  const touchedNodes = new Set();
  let totalCost = 0;

  const steps = [];
  steps.push(
    makeStep(
      steps.length,
      'init',
      `Sort ${sortedEdges.length} edges by ascending weight for Kruskal's greedy pass.`,
      { totalCost: 0 }
    )
  );

  for (const edge of sortedEdges) {
    if (selectedEdgeIds.length === nodes.length - 1) break;
    const uLbl = labels.get(edge.from) ?? edge.from;
    const vLbl = labels.get(edge.to) ?? edge.to;

    if (union(edge.from, edge.to)) {
      selectedEdgeIds.push(edge.id);
      touchedNodes.add(edge.from);
      touchedNodes.add(edge.to);
      totalCost += edge.weight;
      steps.push(
        makeStep(
          steps.length,
          'accept',
          `Kruskal takes the cheapest edge ${uLbl}—${vLbl} (weight ${edge.weight}) that does not form a cycle.`,
          {
            activeNodes: [edge.from, edge.to],
            visitedNodes: Array.from(touchedNodes),
            activeEdges: [edge.id],
            acceptedEdges: selectedEdgeIds.slice(),
            rejectedEdges: rejectedEdges.slice(),
            totalCost,
          }
        )
      );
    } else {
      rejectedEdges.push(edge.id);
      steps.push(
        makeStep(
          steps.length,
          'reject',
          `Reject edge ${uLbl}—${vLbl} (weight ${edge.weight}): ${uLbl} and ${vLbl} are already connected, so it forms a cycle.`,
          {
            activeNodes: [edge.from, edge.to],
            visitedNodes: Array.from(touchedNodes),
            activeEdges: [edge.id],
            acceptedEdges: selectedEdgeIds.slice(),
            rejectedEdges: rejectedEdges.slice(),
            totalCost,
          }
        )
      );
    }
  }

  if (selectedEdgeIds.length !== Math.max(0, nodes.length - 1)) {
    return {
      valid: false,
      optimalCost: Infinity,
      solution: { selectedEdgeIds },
      steps,
      reason: 'Graph is disconnected; no spanning tree exists',
    };
  }

  steps.push(
    makeStep(
      steps.length,
      'done',
      `Minimum spanning tree complete with ${selectedEdgeIds.length} edges and optimal total weight ${totalCost}.`,
      {
        visitedNodes: nodes.map((n) => n.id),
        acceptedEdges: selectedEdgeIds.slice(),
        rejectedEdges: rejectedEdges.slice(),
        totalCost,
      }
    )
  );

  return {
    valid: true,
    optimalCost: totalCost,
    solution: { selectedEdgeIds },
    steps,
  };
}

/**
 * Kahn's alphabetical priority-queue topological sort solver.
 *
 * Optimality metric: among all valid topological orderings of the `N` tasks
 * (every directed prerequisite `u -> v` satisfied), Kahn's priority queue pops
 * the ready zero-in-degree task with the smallest alphabetical `label`
 * (`A < B < C...`) at every step, producing the canonical optimal order
 * `optOrder` with `optimalCost = N` (0 priority inversions).
 */
function solveTopoSort(graph) {
  const labels = nodeLabelMap(graph);
  const { nodes, edges } = graph;
  const inDegree = new Map();
  const adj = new Map();
  const compareByLabel = (a, b) => {
    const la = String(labels.get(a) ?? a);
    const lb = String(labels.get(b) ?? b);
    return la.localeCompare(lb, 'en') || String(a).localeCompare(String(b), 'en');
  };

  for (const node of nodes) {
    inDegree.set(node.id, 0);
    adj.set(node.id, []);
  }
  for (const edge of edges) {
    if (adj.has(edge.from) && inDegree.has(edge.to)) {
      adj.get(edge.from).push({ to: edge.to, edgeId: edge.id });
      inDegree.set(edge.to, inDegree.get(edge.to) + 1);
    }
  }
  for (const list of adj.values()) {
    list.sort((a, b) => compareByLabel(a.to, b.to));
  }

  const ready = nodes
    .filter((n) => inDegree.get(n.id) === 0)
    .map((n) => n.id)
    .sort(compareByLabel);

  const order = [];
  const acceptedEdges = [];
  const steps = [];

  const readyLabels = ready.map((id) => labels.get(id) ?? id).join(', ');
  steps.push(
    makeStep(
      steps.length,
      'init',
      `Compute in-degrees; Kahn's alphabetical priority queue (A < B < C…) begins with zero-dependency tasks [${readyLabels || 'none'}].`,
      {
        frontierNodes: ready.slice(),
        queue: ready.slice(),
        order: [],
      }
    )
  );

  while (ready.length > 0) {
    const u = ready.shift();
    order.push(u);
    const uLbl = labels.get(u) ?? u;

    steps.push(
      makeStep(
        steps.length,
        'pop',
        `Pop smallest ready task ${uLbl} alphabetically (0 remaining prerequisites) and place it #${order.length} in topological order.`,
        {
          activeNode: u,
          visitedNodes: order.slice(),
          frontierNodes: ready.slice(),
          queue: ready.slice(),
          order: order.slice(),
          acceptedEdges: acceptedEdges.slice(),
          totalCost: order.length,
        }
      )
    );

    for (const { to: v, edgeId } of adj.get(u) ?? []) {
      const nextDeg = inDegree.get(v) - 1;
      inDegree.set(v, nextDeg);
      acceptedEdges.push(edgeId);
      const vLbl = labels.get(v) ?? v;

      if (nextDeg === 0) {
        ready.push(v);
        ready.sort(compareByLabel);
        steps.push(
          makeStep(
            steps.length,
            'enqueue',
            `Unlock ${vLbl} via ${uLbl} → ${vLbl}: its last prerequisite finished (in-degree 0), so it enters the alphabetical priority queue.`,
            {
              activeNodes: [u, v],
              visitedNodes: order.slice(),
              frontierNodes: ready.slice(),
              queue: ready.slice(),
              order: order.slice(),
              activeEdges: [edgeId],
              acceptedEdges: acceptedEdges.slice(),
              totalCost: order.length,
            }
          )
        );
      } else {
        steps.push(
          makeStep(
            steps.length,
            'relax',
            `Satisfy ${uLbl} → ${vLbl}; ${vLbl} still waits on ${nextDeg} prerequisite${nextDeg === 1 ? '' : 's'}.`,
            {
              activeNodes: [u, v],
              visitedNodes: order.slice(),
              frontierNodes: ready.slice(),
              queue: ready.slice(),
              order: order.slice(),
              activeEdges: [edgeId],
              acceptedEdges: acceptedEdges.slice(),
              totalCost: order.length,
            }
          )
        );
      }
    }
  }

  if (order.length !== nodes.length) {
    return {
      valid: false,
      optimalCost: 0,
      solution: { order },
      steps,
      reason: 'Graph contains a directed cycle; no topological order exists',
    };
  }

  const orderStr = order.map((id) => labels.get(id) ?? id).join(' → ');
  steps.push(
    makeStep(
      steps.length,
      'done',
      `Optimal alphabetical topological order complete across all ${nodes.length} tasks (cost ${nodes.length}, 0 inversions): ${orderStr}.`,
      {
        visitedNodes: order.slice(),
        order: order.slice(),
        acceptedEdges: acceptedEdges.slice(),
        totalCost: nodes.length,
      }
    )
  );

  return {
    valid: true,
    optimalCost: nodes.length,
    solution: { order },
    steps,
  };
}

/**
 * Edmonds-Karp Maximum Flow solver.
 */
function solveMaxFlow(graph) {
  const labels = nodeLabelMap(graph);
  const { nodes, edges, source, sink } = graph;

  // Build residual network preserving link to original edges
  const adj = new Map();
  for (const node of nodes) adj.set(node.id, []);

  const forwardArcs = [];
  for (const edge of edges) {
    const cap = Number(edge.capacity) || 0;
    const fwd = {
      from: edge.from,
      to: edge.to,
      cap,
      flow: 0,
      origEdgeId: edge.id,
      isForward: true,
      rev: null,
    };
    const rev = {
      from: edge.to,
      to: edge.from,
      cap: edge.directed ? 0 : cap,
      flow: 0,
      origEdgeId: edge.id,
      isForward: false,
      rev: fwd,
    };
    fwd.rev = rev;
    adj.get(edge.from)?.push(fwd);
    adj.get(edge.to)?.push(rev);
    forwardArcs.push(fwd);
  }

  for (const list of adj.values()) {
    list.sort((a, b) => a.to.localeCompare(b.to) || a.origEdgeId.localeCompare(b.origEdgeId));
  }

  const snapshotFlows = () => {
    const out = {};
    for (const arc of forwardArcs) {
      out[arc.origEdgeId] = arc.flow;
    }
    return out;
  };

  let totalFlow = 0;
  const steps = [];
  steps.push(
    makeStep(
      steps.length,
      'init',
      `Initialize Edmonds-Karp with 0 flow from source ${labels.get(source) ?? source} to sink ${labels.get(sink) ?? sink}.`,
      {
        activeNode: source,
        flows: snapshotFlows(),
        totalFlow: 0,
        totalCost: 0,
      }
    )
  );

  if (source !== sink) {
    while (true) {
      // BFS for shortest augmenting path in residual graph
      const parentArc = new Map();
      const visited = new Set([source]);
      const queue = [source];

      while (queue.length > 0 && !visited.has(sink)) {
        const u = queue.shift();
        for (const arc of adj.get(u) ?? []) {
          if (!visited.has(arc.to) && arc.cap > 0) {
            visited.add(arc.to);
            parentArc.set(arc.to, arc);
            queue.push(arc.to);
            if (arc.to === sink) break;
          }
        }
      }

      if (!visited.has(sink)) break;

      // Reconstruct augmenting path & bottleneck
      const pathNodes = [sink];
      const pathArcs = [];
      let bottleneck = Infinity;
      let cur = sink;
      while (cur !== source) {
        const arc = parentArc.get(cur);
        pathArcs.push(arc);
        if (arc.cap < bottleneck) bottleneck = arc.cap;
        cur = arc.from;
        pathNodes.push(cur);
      }
      pathNodes.reverse();
      pathArcs.reverse();

      for (const arc of pathArcs) {
        arc.cap -= bottleneck;
        arc.rev.cap += bottleneck;
        if (arc.isForward) {
          arc.flow += bottleneck;
        } else {
          arc.rev.flow -= bottleneck;
        }
      }
      totalFlow += bottleneck;

      const pathEdgeIds = pathArcs.map((a) => a.origEdgeId);
      const saturatedEdgeIds = forwardArcs
        .filter((a) => a.flow >= (edges.find((e) => e.id === a.origEdgeId)?.capacity ?? 0) && a.flow > 0)
        .map((a) => a.origEdgeId);

      const pathStr = pathNodes.map((id) => labels.get(id) ?? id).join(' → ');
      steps.push(
        makeStep(
          steps.length,
          'augment',
          `BFS finds augmenting path ${pathStr}; push +${bottleneck} bottleneck flow (total flow now ${totalFlow}).`,
          {
            activeNodes: pathNodes.slice(),
            visitedNodes: pathNodes.slice(),
            activeEdges: pathEdgeIds,
            acceptedEdges: saturatedEdgeIds,
            path: pathNodes.slice(),
            flows: snapshotFlows(),
            totalFlow,
            totalCost: totalFlow,
          }
        )
      );
    }
  }

  const finalFlows = snapshotFlows();
  const saturated = edges
    .filter((e) => (finalFlows[e.id] ?? 0) > 0 && finalFlows[e.id] === e.capacity)
    .map((e) => e.id);

  steps.push(
    makeStep(
      steps.length,
      'done',
      `No augmenting paths remain in the residual network; optimal maximum flow is ${totalFlow}.`,
      {
        activeNodes: [source, sink],
        visitedNodes: nodes.map((n) => n.id),
        acceptedEdges: saturated,
        flows: finalFlows,
        totalFlow,
        totalCost: totalFlow,
      }
    )
  );

  return {
    valid: true,
    optimalCost: totalFlow,
    solution: { flows: finalFlows },
    steps,
  };
}

/**
 * Solve any generated puzzle graph deterministically with step-by-step captions.
 * @param {object} graph
 * @returns {{ valid: boolean, optimalCost: number, solution: object, steps: object[], reason?: string }}
 */
export function solvePuzzle(graph) {
  if (!graph || !Array.isArray(graph.nodes) || !Array.isArray(graph.edges)) {
    throw new Error('solvePuzzle: invalid graph object');
  }
  switch (graph.type) {
    case 'shortest-path':
      return solveShortestPath(graph);
    case 'mst':
      return solveMst(graph);
    case 'topo-sort':
      return solveTopoSort(graph);
    case 'max-flow':
      return solveMaxFlow(graph);
    default:
      throw new Error(`solvePuzzle: unknown puzzle type "${graph.type}"`);
  }
}
