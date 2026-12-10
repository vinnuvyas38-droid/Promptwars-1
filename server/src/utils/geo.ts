export function createCirclePolygon(lng: number, lat: number, radiusKm: number, points = 12): number[][][] {
  const coords: number[][] = [];
  const earthRadiusKm = 6371;
  const latRad = (lat * Math.PI) / 180;

  for (let i = 0; i < points; i++) {
    const angle = (2 * Math.PI * i) / points;
    const dLat = (radiusKm / earthRadiusKm) * Math.sin(angle) * (180 / Math.PI);
    const dLng = ((radiusKm / earthRadiusKm) * Math.cos(angle) * (180 / Math.PI)) / Math.cos(latRad);
    coords.push([Number((lng + dLng).toFixed(6)), Number((lat + dLat).toFixed(6))]);
  }
  coords.push([...coords[0]]); // Close the GeoJSON polygon ring
  return [coords];
}

export function haversineDistanceKm(lng1: number, lat1: number, lng2: number, lat2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

