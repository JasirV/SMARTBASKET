import type { GeoPoint } from "../types";

const EARTH_RADIUS_KM = 6371;

/** Great-circle distance in kilometres between two points. */
export function haversineKm(a: GeoPoint, b: GeoPoint): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.latitude - a.latitude);
  const dLon = toRad(b.longitude - a.longitude);
  const lat1 = toRad(a.latitude);
  const lat2 = toRad(b.latitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Formats a distance for display: metres under 1 km, kilometres above. */
export function formatDistanceKm(km: number, locale: string): string {
  if (km < 1) {
    const metres = Math.round(km * 1000);
    return locale === "ar" ? `${metres} م` : `${metres} m`;
  }
  const value = new Intl.NumberFormat(locale === "ar" ? "ar-AE" : "en-AE", {
    maximumFractionDigits: 1,
  }).format(km);
  return locale === "ar" ? `${value} كم` : `${value} km`;
}

export function formatRouteDistance(metres: number, locale: string): string {
  return formatDistanceKm(metres / 1000, locale);
}

/** Google Maps directions link. Uses the public maps URL that needs no API key. */
export function googleDirectionsUrl(branch: GeoPoint, origin?: GeoPoint): string {
  const destination = `${branch.latitude},${branch.longitude}`;
  const params = new URLSearchParams({ api: "1", destination });
  if (origin) params.set("origin", `${origin.latitude},${origin.longitude}`);
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

/** OpenStreetMap directions link on openstreetmap.org. */
export function osmDirectionsUrl(branch: GeoPoint, origin?: GeoPoint): string {
  const to = `${branch.latitude},${branch.longitude}`;
  const from = origin ? `${origin.latitude},${origin.longitude}` : "";
  return `https://www.openstreetmap.org/directions?engine=fossgis_osrm_car&route=${encodeURIComponent(`${from};${to}`)}`;
}

/** OpenStreetMap marker link for a branch. */
export function osmViewUrl(branch: GeoPoint): string {
  return `https://www.openstreetmap.org/?mlat=${branch.latitude}&mlon=${branch.longitude}#map=17/${branch.latitude}/${branch.longitude}`;
}
