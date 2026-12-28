import { test } from "node:test";
import assert from "node:assert/strict";

import { DEMO_INDOOR_MAP } from "../data/demo-indoor";
import {
  dijkstra,
  groupProductsBySection,
  planRoute,
  planRouteForProducts,
} from "./routing";

function demoBase() {
  return {
    nodes: DEMO_INDOOR_MAP.nodes.map((n) => ({
      id: n.id,
      x: n.x,
      y: n.y,
      nodeType: n.nodeType,
      sectionId: n.sectionId,
      isWalkable: n.isWalkable,
    })),
    edges: DEMO_INDOOR_MAP.edges.map((e) => ({
      fromNodeId: e.fromNodeId,
      toNodeId: e.toNodeId,
      distanceM: e.distanceM,
      isBidirectional: e.isBidirectional,
      isAccessible: e.isAccessible,
    })),
    sections: DEMO_INDOOR_MAP.sections.map((s) => ({
      id: s.id,
      nameEn: s.nameEn,
      nameAr: s.nameAr,
      x: s.x,
      y: s.y,
      width: s.width,
      height: s.height,
    })),
  };
}

test("dijkstra finds the shortest path on the demo graph", () => {
  const base = demoBase();
  const result = dijkstra(base.nodes, base.edges, "n-entrance", "n-checkout");
  assert.ok(result);
  assert.equal(result.path[0], "n-entrance");
  assert.equal(result.path[result.path.length - 1], "n-checkout");
  assert.ok(result.distance > 0);
});

test("dijkstra respects one-way edges", () => {
  const nodes = [
    { id: "a", x: 0, y: 0, nodeType: "entrance", sectionId: null, isWalkable: true },
    { id: "b", x: 3, y: 0, nodeType: "junction", sectionId: null, isWalkable: true },
  ];
  const edges = [
    { fromNodeId: "a", toNodeId: "b", distanceM: 3, isBidirectional: false, isAccessible: true },
  ];
  assert.ok(dijkstra(nodes, edges, "a", "b"));
  assert.equal(dijkstra(nodes, edges, "b", "a"), null);
});

test("groups cart products by section and reports missing products", () => {
  const locations = DEMO_INDOOR_MAP.productLocations.map((pl) => ({
    productId: pl.productId,
    sectionId: pl.sectionId,
  }));
  const { stops, missingProductIds } = groupProductsBySection(locations, [
    "demo-product-milk",
    "demo-product-tomatoes",
    "demo-product-milk",
    "not-in-store",
  ]);
  assert.equal(stops.length, 2);
  assert.deepEqual(missingProductIds, ["not-in-store"]);
});

test("demo route visits every cart section from the entrance and ends at checkout", () => {
  const { route, missingProductIds } = planRouteForProducts(DEMO_INDOOR_MAP, [
    "demo-product-milk",
    "demo-product-brown-bread",
    "demo-product-basmati-rice",
    "demo-product-tomatoes",
  ]);
  assert.deepEqual(missingProductIds, []);
  assert.equal(route.startNodeId, "n-entrance");
  assert.equal(route.endNodeId, "n-checkout");
  assert.equal(route.orderedSectionIds.length, 4);
  assert.equal(route.unreachableSectionIds.length, 0);
  assert.equal(route.legs.length, 5);
  assert.equal(route.legs[route.legs.length - 1].sectionId, null);
  assert.equal(route.pathNodeIds[0], "n-entrance");
  assert.equal(route.pathNodeIds[route.pathNodeIds.length - 1], "n-checkout");
  assert.ok(route.totalDistanceM > 0);
  // Only the first leg starts at the entrance.
  const entranceVisits = route.pathNodeIds.filter((id) => id === "n-entrance").length;
  assert.equal(entranceVisits, 1);
});

test("route includes checkout leg even with no products", () => {
  const { route } = planRouteForProducts(DEMO_INDOOR_MAP, []);
  assert.equal(route.legs.length, 1);
  assert.equal(route.legs[0].sectionId, null);
  assert.ok(route.totalDistanceM > 0);
});

test("reports unreachable sections when the graph is disconnected", () => {
  const base = demoBase();
  const nodes = [
    ...base.nodes,
    { id: "n-island", x: 38, y: 2, nodeType: "junction", sectionId: "island-section", isWalkable: true },
  ];
  const sections = [
    ...base.sections,
    { id: "island-section", nameEn: "Island", nameAr: "جزيرة", x: 36, y: 1, width: 2, height: 2 },
  ];
  const route = planRoute({
    nodes,
    edges: base.edges,
    sections,
    stops: [
      { sectionId: DEMO_INDOOR_MAP.sections[0].id, productIds: ["p1"] },
      { sectionId: "island-section", productIds: ["p2"] },
    ],
  });
  assert.deepEqual(route.unreachableSectionIds, ["island-section"]);
  assert.equal(route.orderedSectionIds.length, 1);
});

test("accessibleOnly skips inaccessible edges", () => {
  const base = demoBase();
  const edges = base.edges.map((e) => ({ ...e, isAccessible: false }));
  const route = planRoute({
    nodes: base.nodes,
    edges,
    sections: base.sections,
    stops: [{ sectionId: DEMO_INDOOR_MAP.sections[0].id, productIds: ["p1"] }],
    accessibleOnly: true,
  });
  assert.equal(route.unreachableSectionIds.length, 1);
  assert.equal(route.pathNodeIds.length, 0);
});
