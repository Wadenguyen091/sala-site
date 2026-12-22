# SALA 3D data pack

Public-source starter data for a 3D web prototype of Sala Urban Area, Thu Thiem,
Ho Chi Minh City.

## Area of interest

- Anchor: Sala Park, `10.7712694, 106.7250457`
- Bounding box (WGS84): south `10.7600`, west `106.7140`, north `10.7830`, east `106.7380`
- Coordinate reference system: `EPSG:4326` (GeoJSON longitude/latitude)

## Ready-to-use files

| File | Contents | Feature count |
| --- | --- | ---: |
| `buildings.geojson` | Building footprints and available heights | 279 |
| `roads.geojson` | Roads, paths and related transport lines | 1,133 |
| `water.geojson` | Waterways and water polygons | 20 |
| `landuse.geojson` | Parks, leisure and land-use polygons | 122 |
| `pois.geojson` | Named places, amenities, shops and tourism POIs | 60 |
| `sala-osm.geojson` | Combined render-ready collection | 1,602 |
| `sala-osm.json` | Raw Overpass response | 15,436 OSM elements |
| `sala-osm.overpassql` | Reproducible Overpass query | — |
| `build-geojson.cjs` | Converts the raw response into the layer files | — |
| `references/Sala-brochure.pdf` | Official project brochure for visual reference | — |

Building-height coverage in `buildings.geojson`:

- 41 footprints have an explicit OSM `height` value.
- 18 footprints have a height estimated as `building:levels × 3.2 m`.
- 220 footprints still need a visual or authoritative height estimate.

Each building contains `height_m` and `height_source` so the renderer can keep
measured, level-derived and missing values separate.

## Existing project assets

The project already contains two Sala master-plan images under `public/assets`:

- `imgImage155423.png` — district master map.
- `map-imgImage155424.png` — amenities master map.

These are useful for alignment and art direction. They are images rather than
survey-grade GIS geometry.

## Source and usage notes

- Geometry: OpenStreetMap contributors, licensed under ODbL 1.0. Keep visible
  OpenStreetMap attribution in any public map.
- Place anchor: OpenStreetMap node `4384760684` (Sala Park).
- Project reference: official Sala e-brochure published by Dai Quang Minh/Sala.
  Treat it as a design reference; do not republish the PDF as a downloadable
  website asset without confirming usage rights.
- OSM data is community-maintained and is not a legal survey or an approved
  planning document.
- Multipolygon relations are retained in the raw JSON but the lightweight
  converter currently emits tagged nodes and ways. This is sufficient for the
  prototype layers above; use a full OSM/GIS conversion pipeline if legal or
  engineering precision is required.

## Inputs for higher-fidelity 3D

The public pack is enough for a navigable 2.5D prototype. An exact architectural
model would additionally benefit from any of the following, in preferred order:

1. Georeferenced `glb`/`gltf` or a `3D Tiles` tileset.
2. Source models in `fbx`, `obj`, `skp`, `rvt` or `ifc`, which can be converted.
3. Site-plan/CAD data in `dwg` or `dxf`, ideally with a stated VN-2000 or WGS84
   coordinate system.
4. GIS parcels and approved planning layers in `gpkg`, `shp` or GeoJSON.
5. A floor-count/height table keyed to building or parcel IDs.

For a photorealistic context layer, stream Google Photorealistic 3D Tiles through
the Map Tiles API/CesiumJS. This needs an API key and on-screen attribution; the
tiles should not be copied into this repository.

## Refresh

Run the Overpass query again, save its response as `sala-osm.json`, then run:

```powershell
node data/build-geojson.cjs
```

