const fs = require('node:fs');
const path = require('node:path');

const dataDir = __dirname;
const input = JSON.parse(fs.readFileSync(path.join(dataDir, 'sala-osm.json'), 'utf8'));
const nodes = new Map(
  input.elements
    .filter((item) => item.type === 'node')
    .map((item) => [item.id, [item.lon, item.lat]]),
);

const numeric = (value) => {
  const match = String(value ?? '').replace(',', '.').match(/-?\d+(?:\.\d+)?/);
  return match ? Number(match[0]) : null;
};

const buildingHeight = (tags) => {
  const explicit = numeric(tags.height);
  if (explicit != null) return { height_m: explicit, height_source: 'osm:height' };
  const levels = numeric(tags['building:levels']);
  if (levels != null) return { height_m: levels * 3.2, height_source: 'estimated-from-levels' };
  return { height_m: null, height_source: 'missing' };
};

const features = [];
for (const item of input.elements) {
  const tags = item.tags ?? {};
  if (item.type === 'node' && Object.keys(tags).length) {
    features.push({
      type: 'Feature',
      id: `node/${item.id}`,
      properties: { osm_id: item.id, osm_type: 'node', ...tags },
      geometry: { type: 'Point', coordinates: [item.lon, item.lat] },
    });
  }

  if (item.type !== 'way' || !item.nodes?.length || !Object.keys(tags).length) continue;
  const coordinates = item.nodes.map((id) => nodes.get(id)).filter(Boolean);
  if (coordinates.length < 2) continue;
  const closed = coordinates.length > 3 && item.nodes[0] === item.nodes.at(-1);
  const polygonLike = closed && (tags.building || tags.landuse || tags.leisure || tags.natural === 'water');
  const height = tags.building ? buildingHeight(tags) : {};
  features.push({
    type: 'Feature',
    id: `way/${item.id}`,
    properties: { osm_id: item.id, osm_type: 'way', ...tags, ...height },
    geometry: polygonLike
      ? { type: 'Polygon', coordinates: [coordinates] }
      : { type: 'LineString', coordinates },
  });
}

const collection = (items) => ({
  type: 'FeatureCollection',
  name: 'Sala Urban Area, Ho Chi Minh City',
  source: 'OpenStreetMap contributors',
  license: 'ODbL 1.0',
  features: items,
});

const layers = {
  'sala-osm.geojson': features,
  'buildings.geojson': features.filter((feature) => feature.properties.building),
  'roads.geojson': features.filter((feature) => feature.properties.highway),
  'water.geojson': features.filter(
    (feature) => feature.properties.waterway || feature.properties.natural === 'water',
  ),
  'landuse.geojson': features.filter(
    (feature) => feature.properties.landuse || feature.properties.leisure,
  ),
  'pois.geojson': features.filter(
    (feature) => feature.geometry.type === 'Point' &&
      (feature.properties.amenity || feature.properties.shop || feature.properties.tourism || feature.properties.name),
  ),
};

for (const [filename, layerFeatures] of Object.entries(layers)) {
  fs.writeFileSync(path.join(dataDir, filename), JSON.stringify(collection(layerFeatures)));
  console.log(`${filename}: ${layerFeatures.length} features`);
}
