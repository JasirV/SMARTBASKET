import type { IndoorMapData } from "../types";

/**
 * Indoor route planning on the store navigation graph.
 *
 * Input coordinates are metres on the store map, with the origin at the top
 * left. The route uses Dijkstra for shortest paths and a nearest-neighbour
 * order with 2-opt improvement for the visit order. No GPS is used.
 */

export interface RouteNode {
  id: string;
  x: number;
  y: number;
  nodeType: string;
  sectionId: string | null;
  isWalkable: boolean;
}

export interface RouteEdge {
  fromNodeId: string;
  toNodeId: string;
  distanceM: number | null;
  isBidirectional: boolean;
  isAccessible: boolean;
}

export interface RouteSection {
  id: string;
  nameEn: string;
  nameAr: string;
  x: number | null;
  y: number | null;
  width: number | null;
  height: number | null;
}

export interface RouteStop {
  sectionId: string;
  productIds: string[];
}

export interface RouteRequest {
  nodes: RouteNode[];
  edges: RouteEdge[];
  sections: RouteSection[];
  stops: RouteStop[];
  entranceNodeId?: string | null;
  checkoutNodeId?: string | null;
  accessibleOnly?: boolean;
}

export interface RoutePoint {
  nodeId: string;
  x: number;
  y: number;
}

export interface RouteLeg {
  sectionId: string | null;
  productIds: string[];
  distanceM: number;
  pathNodeIds: string[];
}

export interface RouteResult {
  startNodeId: string | null;
  endNodeId: string | null;
  pathNodeIds: string[];
  points: RoutePoint[];
  legs: RouteLeg[];
  orderedSectionIds: string[];
  totalDistanceM: number;
  unreachableSectionIds: string[];
}

interface DijkstraResult {
  distance: number;
  path: string[];
}

function euclidean(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** Shortest path between two nodes using Dijkstra's algorithm. */
export function dijkstra(
  nodes: RouteNode[],
  edges: RouteEdge[],
  startId: string,
  endId: string,
  options: { accessibleOnly?: boolean } = {},
): DijkstraResult | null {
  const nodeById = new Map(nodes.map((n) => [n.id, n]));
  if (!nodeById.has(startId) || !nodeById.has(endId)) return null;

  const adjacency = new Map<string, { to: string; weight: number }[]>();
  for (const node of nodes) {
    if (node.isWalkable) adjacency.set(node.id, []);
  }

  for (const edge of edges) {
    if (options.accessibleOnly && !edge.isAccessible) continue;
    const from = nodeById.get(edge.fromNodeId);
    const to = nodeById.get(edge.toNodeId);
    if (!from || !to || !from.isWalkable || !to.isWalkable) continue;
    const weight =
      edge.distanceM != null && edge.distanceM > 0
        ? edge.distanceM
        : euclidean(from, to);
    if (weight <= 0) continue;
    adjacency.get(edge.fromNodeId)?.push({ to: edge.toNodeId, weight });
    if (edge.isBidirectional) {
      adjacency.get(edge.toNodeId)?.push({ to: edge.fromNodeId, weight });
    }
  }

  if (startId === endId) return { distance: 0, path: [startId] };
  if (!adjacency.has(startId) || !adjacency.has(endId)) return null;

  const dist = new Map<string, number>();
  const previous = new Map<string, string>();
  const visited = new Set<string>();
  dist.set(startId, 0);

  while (true) {
    let current: string | null = null;
    let currentDist = Infinity;
    for (const [id, value] of dist) {
      if (!visited.has(id) && value < currentDist) {
        current = id;
        currentDist = value;
      }
    }
    if (current === null) break;
    if (current === endId) break;
    visited.add(current);

    for (const next of adjacency.get(current) ?? []) {
      if (visited.has(next.to)) continue;
      const candidate = currentDist + next.weight;
      if (candidate < (dist.get(next.to) ?? Infinity)) {
        dist.set(next.to, candidate);
        previous.set(next.to, current);
      }
    }
  }

  const total = dist.get(endId);
  if (total === undefined) return null;

  const path: string[] = [endId];
  let cursor = endId;
  while (cursor !== startId) {
    const prev = previous.get(cursor);
    if (!prev) return null;
    path.unshift(prev);
    cursor = prev;
  }
  return { distance: total, path };
}

function sectionCenter(section: RouteSection): { x: number; y: number } | null {
  if (
    section.x == null ||
    section.y == null ||
    section.width == null ||
    section.height == null
  ) {
    return null;
  }
  return { x: section.x + section.width / 2, y: section.y + section.height / 2 };
}

/** Finds the best walkable node to use as the stop for a section. */
export function nodeForSection(
  section: RouteSection,
  nodes: RouteNode[],
): RouteNode | null {
  const walkable = nodes.filter((n) => n.isWalkable);
  const linked = walkable.find((n) => n.sectionId === section.id);
  if (linked) return linked;
  const center = sectionCenter(section);
  if (!center) return null;
  let best: RouteNode | null = null;
  let bestDistance = Infinity;
  for (const node of walkable) {
    // Prefer open walkway nodes over nodes that belong to another section.
    const penalty = node.sectionId && node.sectionId !== section.id ? 0.5 : 0;
    const distance = euclidean(node, center) + penalty;
    if (distance < bestDistance) {
      bestDistance = distance;
      best = node;
    }
  }
  return best;
}

/**
 * Groups a product list by store section. Products are matched by product ID
 * to product locations. Missing products are reported separately.
 */
export function groupProductsBySection(
  productLocations: { productId: string; sectionId: string }[],
  productIds: string[],
): { stops: RouteStop[]; missingProductIds: string[] } {
  const bySection = new Map<string, string[]>();
  const missing: string[] = [];
  const seen = new Set<string>();

  for (const productId of productIds) {
    if (seen.has(productId)) continue;
    seen.add(productId);
    const locations = productLocations.filter((pl) => pl.productId === productId);
    if (locations.length === 0) {
      missing.push(productId);
      continue;
    }
    for (const location of locations) {
      const list = bySection.get(location.sectionId) ?? [];
      list.push(productId);
      bySection.set(location.sectionId, list);
    }
  }

  const stops = Array.from(bySection.entries()).map(([sectionId, products]) => ({
    sectionId,
    productIds: Array.from(new Set(products)),
  }));
  return { stops, missingProductIds: missing };
}

/**
 * Plans a walking route: entrance -> each stop section -> checkout.
 * Each section maps to a walkable node and Dijkstra computes each leg.
 */
export function planRoute(request: RouteRequest): RouteResult {
  const walkable = request.nodes.filter((n) => n.isWalkable);
  const requestedStart = request.entranceNodeId
    ? walkable.find((n) => n.id === request.entranceNodeId)
    : undefined;
  const startNode =
    requestedStart ??
    walkable.find((n) => n.nodeType === "entrance") ??
    walkable[0] ??
    null;

  const requestedEnd = request.checkoutNodeId
    ? walkable.find((n) => n.id === request.checkoutNodeId)
    : undefined;
  const endNode =
    requestedEnd ??
    walkable.find((n) => n.nodeType === "checkout") ??
    null;

  const empty: RouteResult = {
    startNodeId: startNode?.id ?? null,
    endNodeId: endNode?.id ?? null,
    pathNodeIds: [],
    points: [],
    legs: [],
    orderedSectionIds: [],
    totalDistanceM: 0,
    unreachableSectionIds: request.stops.map((s) => s.sectionId),
  };
  if (!startNode) return empty;

  const options = { accessibleOnly: request.accessibleOnly };
  const sectionById = new Map(request.sections.map((s) => [s.id, s]));

  // Resolve each stop to a walkable node.
  const resolvedStops: {
    sectionId: string;
    productIds: string[];
    nodeId: string;
    order: number;
  }[] = [];
  const unreachable = new Set<string>();
  const nodeCache = new Map<string, DijkstraResult | null>();

  const shortest = (from: string, to: string): DijkstraResult | null => {
    const key = `${from}|${to}`;
    if (!nodeCache.has(key)) {
      nodeCache.set(key, dijkstra(request.nodes, request.edges, from, to, options));
    }
    return nodeCache.get(key) ?? null;
  };

  request.stops.forEach((stop, index) => {
    const section = sectionById.get(stop.sectionId);
    const node = section ? nodeForSection(section, walkable) : null;
    if (!node) {
      unreachable.add(stop.sectionId);
      return;
    }
    const fromStart = shortest(startNode.id, node.id);
    const toEnd = endNode ? shortest(node.id, endNode.id) : null;
    if (!fromStart || (endNode && !toEnd)) {
      unreachable.add(stop.sectionId);
      return;
    }
    resolvedStops.push({
      sectionId: stop.sectionId,
      productIds: stop.productIds,
      nodeId: node.id,
      order: index,
    });
  });

  // Collapse stops that resolve to the same node, keeping section order.
  const deduped: typeof resolvedStops = [];
  for (const stop of resolvedStops) {
    const existing = deduped.find((s) => s.nodeId === stop.nodeId);
    if (existing) {
      existing.productIds = Array.from(
        new Set([...existing.productIds, ...stop.productIds]),
      );
    } else {
      deduped.push({ ...stop });
    }
  }

  const legCost = (fromNode: string, toNode: string): number =>
    shortest(fromNode, toNode)?.distance ?? Infinity;

  const orderCost = (order: typeof deduped): number => {
    if (order.length === 0) {
      return endNode ? legCost(startNode.id, endNode.id) : 0;
    }
    let cost = legCost(startNode.id, order[0].nodeId);
    for (let i = 1; i < order.length; i += 1) {
      cost += legCost(order[i - 1].nodeId, order[i].nodeId);
    }
    if (endNode) cost += legCost(order[order.length - 1].nodeId, endNode.id);
    return cost;
  };

  // Nearest-neighbour order from the entrance.
  const remaining = [...deduped];
  const ordered: typeof deduped = [];
  let cursor = startNode.id;
  while (remaining.length > 0) {
    let bestIndex = 0;
    let bestCost = Infinity;
    for (let i = 0; i < remaining.length; i += 1) {
      const cost = legCost(cursor, remaining[i].nodeId);
      if (cost < bestCost - 1e-9) {
        bestCost = cost;
        bestIndex = i;
      }
    }
    const [next] = remaining.splice(bestIndex, 1);
    ordered.push(next);
    cursor = next.nodeId;
  }

  // 2-opt improvement for the visit order.
  let improved = true;
  let currentCost = orderCost(ordered);
  let guard = 0;
  while (improved && ordered.length > 2 && guard < 50) {
    improved = false;
    guard += 1;
    for (let i = 0; i < ordered.length - 1; i += 1) {
      for (let j = i + 1; j < ordered.length; j += 1) {
        const candidate = [
          ...ordered.slice(0, i),
          ...ordered.slice(i, j + 1).reverse(),
          ...ordered.slice(j + 1),
        ];
        const cost = orderCost(candidate);
        if (cost < currentCost - 1e-9) {
          ordered.splice(0, ordered.length, ...candidate);
          currentCost = cost;
          improved = true;
        }
      }
    }
  }

  const legs: RouteLeg[] = [];
  const pathNodeIds: string[] = [];
  const appendPath = (path: string[]) => {
    for (const id of path) {
      if (pathNodeIds[pathNodeIds.length - 1] !== id) pathNodeIds.push(id);
    }
  };

  let from = startNode.id;
  for (const stop of ordered) {
    const leg = shortest(from, stop.nodeId);
    if (!leg) continue;
    appendPath(leg.path);
    legs.push({
      sectionId: stop.sectionId,
      productIds: stop.productIds,
      distanceM: leg.distance,
      pathNodeIds: leg.path,
    });
    from = stop.nodeId;
  }
  if (endNode) {
    const leg = shortest(from, endNode.id);
    if (leg) {
      appendPath(leg.path);
      legs.push({
        sectionId: null,
        productIds: [],
        distanceM: leg.distance,
        pathNodeIds: leg.path,
      });
    }
  }

  const nodeMap = new Map(request.nodes.map((n) => [n.id, n]));
  const points: RoutePoint[] = pathNodeIds
    .map((id) => nodeMap.get(id))
    .filter((n): n is RouteNode => Boolean(n))
    .map((n) => ({ nodeId: n.id, x: n.x, y: n.y }));

  const totalDistanceM = legs.reduce((sum, leg) => sum + leg.distanceM, 0);

  return {
    startNodeId: startNode.id,
    endNodeId: endNode?.id ?? null,
    pathNodeIds,
    points,
    legs,
    orderedSectionIds: ordered.map((s) => s.sectionId),
    totalDistanceM,
    unreachableSectionIds: Array.from(unreachable),
  };
}

/** Convenience helper for a full store map and a list of product IDs. */
export function planRouteForProducts(
  mapData: IndoorMapData,
  productIds: string[],
  options: { accessibleOnly?: boolean } = {},
): { route: RouteResult; missingProductIds: string[] } {
  const { stops, missingProductIds } = groupProductsBySection(
    mapData.productLocations.map((pl) => ({
      productId: pl.productId,
      sectionId: pl.sectionId,
    })),
    productIds,
  );
  const route = planRoute({
    nodes: mapData.nodes.map((n) => ({
      id: n.id,
      x: n.x,
      y: n.y,
      nodeType: n.nodeType,
      sectionId: n.sectionId,
      isWalkable: n.isWalkable,
    })),
    edges: mapData.edges.map((e) => ({
      fromNodeId: e.fromNodeId,
      toNodeId: e.toNodeId,
      distanceM: e.distanceM,
      isBidirectional: e.isBidirectional,
      isAccessible: e.isAccessible,
    })),
    sections: mapData.sections.map((s) => ({
      id: s.id,
      nameEn: s.nameEn,
      nameAr: s.nameAr,
      x: s.x,
      y: s.y,
      width: s.width,
      height: s.height,
    })),
    stops,
    accessibleOnly: options.accessibleOnly,
  });
  return { route, missingProductIds };
}
