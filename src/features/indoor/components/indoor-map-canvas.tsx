import type {
  IndoorEdge,
  IndoorMapMeta,
  IndoorNode,
  IndoorProductLocation,
  IndoorSection,
} from "../types";

interface IndoorMapCanvasProps {
  map: IndoorMapMeta;
  sections: IndoorSection[];
  nodes?: IndoorNode[];
  edges?: IndoorEdge[];
  productLocations?: IndoorProductLocation[];
  routePoints?: { x: number; y: number }[];
  routeStops?: { x: number; y: number; label: string }[];
  highlightSectionIds?: string[];
  locale: string;
  ariaLabel: string;
  showGraph?: boolean;
  showProductMarkers?: boolean;
  className?: string;
}

const SECTION_STYLES: Record<string, { fill: string; stroke: string }> = {
  aisle: { fill: "#dbeafe", stroke: "#3b82f6" },
  department: { fill: "#dcfce7", stroke: "#16a34a" },
  shelf: { fill: "#fef3c7", stroke: "#d97706" },
  checkout: { fill: "#ede9fe", stroke: "#7c3aed" },
  entrance: { fill: "#fee2e2", stroke: "#dc2626" },
  service: { fill: "#f1f5f9", stroke: "#64748b" },
};

function sectionStyle(type: string) {
  return SECTION_STYLES[type] ?? SECTION_STYLES.aisle;
}

function truncate(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

/** Static SVG floor plan with sections, labels, product markers, and a route. */
export function IndoorMapCanvas({
  map,
  sections,
  nodes = [],
  edges = [],
  productLocations = [],
  routePoints = [],
  routeStops = [],
  highlightSectionIds = [],
  locale,
  ariaLabel,
  showGraph = false,
  showProductMarkers = true,
  className,
}: IndoorMapCanvasProps) {
  const width = map.widthM > 0 ? map.widthM : 40;
  const height = map.heightM > 0 ? map.heightM : 30;
  const nodeById = new Map(nodes.map((node) => [node.id, node]));
  const highlighted = new Set(highlightSectionIds);

  return (
    <div
      className={`overflow-hidden rounded-xl border border-border bg-surface ${className ?? ""}`}
      style={{ aspectRatio: `${width} / ${height}` }}
    >
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-full w-full"
        role="img"
        aria-label={ariaLabel}
      >
        <rect x={0} y={0} width={width} height={height} fill="#f8fafc" />
        {map.floorPlanUrl ? (
          <image
            href={map.floorPlanUrl}
            x={0}
            y={0}
            width={width}
            height={height}
            preserveAspectRatio="none"
            opacity={0.95}
          />
        ) : null}

        {showGraph
          ? edges.map((edge) => {
              const from = nodeById.get(edge.fromNodeId);
              const to = nodeById.get(edge.toNodeId);
              if (!from || !to) return null;
              return (
                <line
                  key={edge.id}
                  x1={from.x}
                  y1={from.y}
                  x2={to.x}
                  y2={to.y}
                  stroke="#94a3b8"
                  strokeWidth={0.16}
                  strokeDasharray="0.5 0.4"
                />
              );
            })
          : null}

        {sections.map((section) => {
          if (
            section.x == null ||
            section.y == null ||
            section.width == null ||
            section.height == null
          ) {
            return null;
          }
          const sx = section.x;
          const sy = section.y;
          const sw = section.width;
          const sh = section.height;
          const style = sectionStyle(section.sectionType);
          const isHighlighted = highlighted.has(section.id);
          const name = locale === "ar" ? section.nameAr : section.nameEn;
          const label =
            sw < 5
              ? section.code ?? name
              : section.code
                ? `${section.code} · ${name}`
                : name;
          const fontSize = Math.max(
            0.7,
            Math.min(1.25, sh * 0.34, sw * 0.14),
          );
          return (
            <g key={section.id}>
              <rect
                x={sx}
                y={sy}
                width={sw}
                height={sh}
                rx={0.3}
                fill={style.fill}
                fillOpacity={isHighlighted ? 0.75 : 0.35}
                stroke={isHighlighted ? "#059669" : style.stroke}
                strokeWidth={isHighlighted ? 0.24 : 0.1}
              />
              <text
                x={sx + sw / 2}
                y={isHighlighted ? sy + sh / 2 - 0.15 : sy + sh / 2}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={fontSize}
                fontWeight={700}
                fill="#1e293b"
              >
                {truncate(label, Math.max(8, Math.floor(sw * 1.6)))}
              </text>

              {showProductMarkers
                ? productLocations
                    .filter((location) => location.sectionId === section.id)
                    .map((location, index) => {
                      const cx = Math.min(
                        sx + sw - 0.5,
                        sx + 0.8 + (index % 8) * 1.15,
                      );
                      const cy = sy + sh - 0.5;
                      return (
                        <circle
                          key={location.id}
                          cx={cx}
                          cy={cy}
                          r={0.3}
                          fill="#f59e0b"
                          stroke="#ffffff"
                          strokeWidth={0.08}
                        >
                          <title>
                            {`${locale === "ar" ? location.productNameAr : location.productNameEn}${location.shelfLabel ? ` · ${location.shelfLabel}` : ""}`}
                          </title>
                        </circle>
                      );
                    })
                : null}
            </g>
          );
        })}

        {showGraph
          ? nodes.map((node) => (
              <circle
                key={node.id}
                cx={node.x}
                cy={node.y}
                r={node.nodeType === "entrance" || node.nodeType === "checkout" ? 0.42 : 0.28}
                fill={
                  node.nodeType === "entrance"
                    ? "#dc2626"
                    : node.nodeType === "checkout"
                      ? "#7c3aed"
                      : "#475569"
                }
                stroke="#ffffff"
                strokeWidth={0.08}
              >
                <title>{node.label ?? node.nodeType}</title>
              </circle>
            ))
          : null}

        {routePoints.length > 1 ? (
          <polyline
            points={routePoints.map((point) => `${point.x},${point.y}`).join(" ")}
            fill="none"
            stroke="#059669"
            strokeWidth={0.32}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ) : null}

        {routePoints.map((point, index) => (
          <circle
            key={`${point.x}-${point.y}-${index}`}
            cx={point.x}
            cy={point.y}
            r={0.16}
            fill="#059669"
          />
        ))}

        {routeStops.map((stop) => (
          <g key={`${stop.x}-${stop.y}-${stop.label}`}>
            <circle
              cx={stop.x}
              cy={stop.y}
              r={0.85}
              fill="#059669"
              stroke="#ffffff"
              strokeWidth={0.14}
            />
            <text
              x={stop.x}
              y={stop.y}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize={0.95}
              fontWeight={700}
              fill="#ffffff"
            >
              {stop.label}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}
