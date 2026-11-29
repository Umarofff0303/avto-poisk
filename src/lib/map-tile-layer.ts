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
  let disposed = false;
  let fallbackScheduled = false;
  let inspectedTiles = 0;
  let placeholderTiles = 0;
  const scheduleFallback = () => {
    if (disposed || usingFallback || fallbackScheduled || !map.getContainer().isConnected) return;
    // Wait until Leaflet finishes its tileload/tileerror callback before removing
    // the layer; removing it synchronously from that callback can null its map
    // reference before Leaflet's own fade bookkeeping completes.
    fallbackScheduled = true;
    requestAnimationFrame(() => {
      fallbackScheduled = false;
      if (disposed || usingFallback || !map.getContainer().isConnected) return;
      usingFallback = true;
      map.getContainer().dataset.tileProvider = 'openstreetmap';
      if (map.hasLayer(carto)) map.removeLayer(carto);
      openStreetMap.addTo(map);
      requestAnimationFrame(() => {
        if (!disposed && map.getContainer().isConnected) map.invalidateSize({ pan: false });
      });
    });
  };

  const inspectTile = (event: L.TileEvent) => {
    if (disposed || usingFallback) return;
    const tile = event.tile as HTMLImageElement;
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 64;
      canvas.height = 64;
      const context = canvas.getContext('2d', { willReadFrequently: true });
      if (!context) { scheduleFallback(); return; }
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
      if (inspectedTiles >= 3 && placeholderTiles === inspectedTiles) scheduleFallback();
    } catch {
      // If a tile cannot be checked because the provider blocks canvas access,
      // prefer the keyless OSM tiles over showing a possible placeholder.
      scheduleFallback();
    }
  };

  map.getContainer().dataset.tileProvider = 'cartodb-positron';
  map.once('unload', () => {
    disposed = true;
    carto.off('tileerror', scheduleFallback);
    carto.off('tileload', inspectTile);
  });
  carto.on('tileerror', scheduleFallback);
  // Some tile gateways return a 200 placeholder image with an API-key watermark.
  // That does not emit Leaflet's tileerror event, so detect a nearly uniform tile too.
  carto.on('tileload', inspectTile);
  carto.addTo(map);
}
