/** Shared types for the SmartBasket UAE store locator and indoor navigation. */

export type SectionType =
  | "aisle"
  | "shelf"
  | "department"
  | "checkout"
  | "entrance"
  | "service";

export type NodeType =
  | "entrance"
  | "exit"
  | "waypoint"
  | "junction"
  | "checkout"
  | "elevator"
  | "stairs"
  | "section";

export interface IndoorSection {
  id: string;
  nameEn: string;
  nameAr: string;
  code: string | null;
  sectionType: SectionType | string;
  x: number | null;
  y: number | null;
  width: number | null;
  height: number | null;
  categoryId: string | null;
}

export interface IndoorNode {
  id: string;
  sectionId: string | null;
  nodeType: NodeType | string;
  label: string | null;
  x: number;
  y: number;
  isWalkable: boolean;
}

export interface IndoorEdge {
  id: string;
  fromNodeId: string;
  toNodeId: string;
  distanceM: number | null;
  isBidirectional: boolean;
  isAccessible: boolean;
}

export interface IndoorProductLocation {
  id: string;
  productId: string;
  sectionId: string;
  shelfLabel: string | null;
  notes: string | null;
  isPrimary: boolean;
  productNameEn: string;
  productNameAr: string;
}

export interface IndoorMapMeta {
  id: string;
  branchId: string;
  nameEn: string;
  nameAr: string;
  widthM: number;
  heightM: number;
  floorPlanUrl: string | null;
}

export interface IndoorMapData {
  map: IndoorMapMeta;
  sections: IndoorSection[];
  nodes: IndoorNode[];
  edges: IndoorEdge[];
  productLocations: IndoorProductLocation[];
}

export interface StoreBranch {
  id: string;
  slug: string;
  nameEn: string;
  nameAr: string;
  storeSlug: string;
  storeNameEn: string;
  storeNameAr: string;
  emirate: string;
  area: string | null;
  addressLine: string | null;
  latitude: number;
  longitude: number;
  phone: string | null;
  openingHours: string | null;
  hasIndoorMap: boolean;
}

export interface GeoPoint {
  latitude: number;
  longitude: number;
}
