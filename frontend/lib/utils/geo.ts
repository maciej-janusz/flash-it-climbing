export interface GeoCoordinates {
  latitude: number;
  longitude: number;
}

/**
 * Parses various coordinate string formats into a latitude/longitude object.
 * Supported formats:
 * - Decimal (e.g. 50.123, 19.456)
 * - N/E/S/W notation (e.g. 50.123 N, 19.456 E)
 * - Google Maps URL (e.g. https://www.google.com/maps/.../@50.435,19.544,15z)
 * - DMS simple (e.g. 50°26'08.2"N 19°32'39.1"E)
 */
export function parseCoordinates(input: string): GeoCoordinates | null {
  const str = input.trim();
  if (!str) return null;

  // 1. Google Maps URL parsing
  // Matches ...@lat,lng,...
  const urlMatch = str.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
  if (urlMatch) {
    const lat = parseFloat(urlMatch[1]);
    const lng = parseFloat(urlMatch[2]);
    if (isValidCoord(lat, lng)) return { latitude: lat, longitude: lng };
  }

  // 2. Simple Decimal Match (e.g., 50.123, 19.456 or 50.123 19.456)
  // Matches optional minus, digits, dot, digits
  const decRegex = /(-?\d{1,2}\.\d+)[,\s]+(-?\d{1,3}\.\d+)/;
  const decMatch = str.match(decRegex);
  if (decMatch) {
    const lat = parseFloat(decMatch[1]);
    const lng = parseFloat(decMatch[2]);
    if (isValidCoord(lat, lng)) return { latitude: lat, longitude: lng };
  }

  // 3. Decimal with N/S/E/W (e.g., 50.123 N, 19.456 E)
  // Warning: regex here is a bit simplified
  const dirRegex = /(\d{1,2}\.\d+)\s*([NS])\s*,?\s*(\d{1,3}\.\d+)\s*([EW])/i;
  const dirMatch = str.match(dirRegex);
  if (dirMatch) {
    let lat = parseFloat(dirMatch[1]);
    if (dirMatch[2].toUpperCase() === 'S') lat = -lat;
    
    let lng = parseFloat(dirMatch[3]);
    if (dirMatch[4].toUpperCase() === 'W') lng = -lng;

    if (isValidCoord(lat, lng)) return { latitude: lat, longitude: lng };
  }

  // 4. DMS (Degrees, Minutes, Seconds) parsing - basic
  // e.g. 50°26'08.2"N 19°32'39.1"E
  const dmsRegex = /(\d{1,3})[°\s]+(\d{1,2})['\s]+(\d{1,2}(?:\.\d+)?)["\s]*([NS])\s*,?\s*(\d{1,3})[°\s]+(\d{1,2})['\s]+(\d{1,2}(?:\.\d+)?)["\s]*([EW])/i;
  const dmsMatch = str.match(dmsRegex);
  if (dmsMatch) {
    const latDeg = parseFloat(dmsMatch[1]);
    const latMin = parseFloat(dmsMatch[2]);
    const latSec = parseFloat(dmsMatch[3]);
    let lat = latDeg + latMin / 60 + latSec / 3600;
    if (dmsMatch[4].toUpperCase() === 'S') lat = -lat;

    const lngDeg = parseFloat(dmsMatch[5]);
    const lngMin = parseFloat(dmsMatch[6]);
    const lngSec = parseFloat(dmsMatch[7]);
    let lng = lngDeg + lngMin / 60 + lngSec / 3600;
    if (dmsMatch[8].toUpperCase() === 'W') lng = -lng;

    if (isValidCoord(lat, lng)) return { latitude: lat, longitude: lng };
  }

  return null;
}

function isValidCoord(lat: number, lng: number): boolean {
  return lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
}

/**
 * Google Maps short links (e.g. https://maps.app.goo.gl/xyz) carry no coordinates
 * in the URL itself -- only the destination after a server-side redirect does --
 * so parseCoordinates can never resolve them. Callers should detect this case and
 * ask the backend to follow the redirect instead (see routebaseApi.resolveMapsShortLink).
 */
export function isMapsShortLink(input: string): boolean {
  try {
    const host = new URL(input.trim()).hostname;
    return host === "maps.app.goo.gl" || host === "goo.gl";
  } catch {
    return false;
  }
}
