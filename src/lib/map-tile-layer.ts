import L from 'leaflet';

export type MapTileProvider = 'cartodb-positron' | 'openstreetmap';

/** Add CartoDB Positron Light tiles, falling back to keyless OpenStreetMap on tile failure. */
export function addMapBaseTileLayer(map: L.Map): void {
  const carto = L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
    subdomains: 'abcd',
    maxZoom: 19,
    crossOrigin: 'anonymous',
    attribution: '&copy; OpenStreetMap contributors &copy; CARTO',
  });
  const openStreetMap = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; OpenStreetMap contributors',
  });

  let usingFallback = false;
  let inspectedTiles = 0;
  let placeholderTiles = 0;
  const useFallback = () => {
    if (usingFallback) return;
    usingFallback = true;
    map.getContainer().dataset.tileProvider = 'openstreetmap';
    if (map.hasLayer(carto)) map.removeLayer(carto);
    openStreetMap.addTo(map);
    requestAnimationFrame(() => map.invalidateSize({ pan: false }));
  };

  map.getContainer().dataset.tileProvider = 'cartodb-positron';
  carto.on('tileerror', useFallback);
  // Some tile gateways return a 200 placeholder image with an API-key watermark.
  // That does not emit Leaflet's tileerror event, so detect a nearly uniform tile too.
  carto.on('tileload', event => {
    if (usingFallback) return;
    const tile = event.tile as HTMLImageElement;
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 64;
      canvas.height = 64;
      const context = canvas.getContext('2d', { willReadFrequently: true });
      if (!context) { useFallback(); return; }
      context.drawImage(tile, 0, 0, canvas.width, canvas.height);
      const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
      const colors = new Set<number>();
      for (let index = 0; index < pixels.length; index += 16) {
        const color = (pixels[index] >> 4) << 8 | (pixels[index + 1] >> 4) << 4 | (pixels[index + 2] >> 4);
        colors.add(color);
        if (colors.size > 24) break;
      }
      inspectedTiles += 1;
      if (colors.size <= 24) placeholderTiles += 1;
      // Require three independent placeholder-like tiles to avoid mistaking a
      // quiet rural tile for the provider's repeated API-key error image.
      if (inspectedTiles >= 3 && placeholderTiles === inspectedTiles) useFallback();
    } catch {
      // If a tile cannot be checked because the provider blocks canvas access,
      // prefer the keyless OSM tiles over showing a possible placeholder.
      useFallback();
    }
  });
  carto.addTo(map);
}
