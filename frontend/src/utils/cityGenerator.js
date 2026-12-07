import cityAssets from '../data/city-assets.json';

export const CITY_RADIUS = 15;
export const CORNER_CUT = 5;

const RING_ROAD = 12;
const QUARTER_TURN = Math.PI / 2;

function seededValue(x, z) {
  const hash = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
  return hash - Math.floor(hash);
}

function catalog(packageId, matches) {
  const assets = cityAssets.packages.find(item => item.packageId === packageId).assets;
  return assets.filter(matches).map(asset => ({ ...asset, pkg: packageId }));
}

const roads = catalog('kenney-roads', asset => asset.category === 'road');
const buildings = catalog('kenney-city-kit', asset => asset.category === 'standard');
const skyscrapers = catalog('kenney-city-kit', asset => asset.category === 'skyscraper');
const suburbs = catalog('kenney-suburb-city', asset => asset.category === 'suburb-building');
const industrial = catalog('kenney-industrial-city', asset => asset.category === 'industrial-building');
const trees = catalog('kenney-nature', asset => asset.filename.startsWith('tree_'));

function insideIsland(x, z) {
  return Math.max(Math.abs(x), Math.abs(z)) <= CITY_RADIUS
    && Math.abs(x) + Math.abs(z) <= CITY_RADIUS * 2 - CORNER_CUT - 1;
}

function isPlaza(x, z) {
  return Math.max(Math.abs(x), Math.abs(z)) <= 1;
}

function isRoad(x, z) {
  return Math.max(Math.abs(x), Math.abs(z)) <= RING_ROAD
    && (x % 4 === 0 || z % 4 === 0)
    && !isPlaza(x, z);
}

// Clockwise bits indicate roads leading east, south, west and north.
const roadShapes = [
  ['end', 0], ['end', 0], ['end', -1], ['bend', 1],
  ['end', 2], ['straight', 0], ['bend', 0], ['intersection', 0],
  ['end', 1], ['bend', 2], ['straight', 1], ['intersection', 1],
  ['bend', -1], ['intersection', 2], ['intersection', -1], ['crossroad', 0],
].map(([shape, turns]) => ({
  asset: roads.find(asset => asset.filename === `road-${shape}.glb`),
  rotationY: turns * QUARTER_TURN,
}));

function roadAt(x, z) {
  const connects = (nextX, nextZ) => isRoad(nextX, nextZ) || isPlaza(nextX, nextZ);
  const shape = Number(connects(x + 1, z))
    + Number(connects(x, z + 1)) * 2
    + Number(connects(x - 1, z)) * 4
    + Number(connects(x, z - 1)) * 8;
  return roadShapes[shape];
}

function lotAt(x, z) {
  const distance = Math.max(Math.abs(x), Math.abs(z));
  const variety = seededValue(x + 24, z + 37);
  const height = seededValue(z + 19, x + 63);

  if (distance >= RING_ROAD) {
    if (distance === RING_ROAD + 1 && variety < 0.5) return [suburbs, 0.92 + height * 0.2];
    if (variety < 0.66) return [trees, 0.55 + height * 0.45];
    return [];
  }

  if (variety < 0.13) return [trees, 0.43 + height * 0.48];
  if (distance < 7 && variety > 0.62) return [skyscrapers, 1.02 + height * 0.47];
  if (x < -6 && z > 4 && variety > 0.38) return [industrial, 0.83 + height * 0.23];
  if (distance > 8 && variety > 0.61) return [suburbs, 0.89 + height * 0.2];
  return [buildings, 0.83 + height * 0.36];
}

export function generateCityGrid() {
  const grid = [];

  for (let z = -CITY_RADIUS; z <= CITY_RADIUS; z++) {
    for (let x = -CITY_RADIUS; x <= CITY_RADIUS; x++) {
      if (!insideIsland(x, z) || isPlaza(x, z)) continue;

      if (isRoad(x, z)) {
        grid.push({ x, z, scaleXZ: 1, scaleY: 1, ...roadAt(x, z) });
        continue;
      }

      const [catalog, height] = lotAt(x, z);
      if (!catalog) continue;

      const asset = catalog[Math.floor(seededValue(x + 51, z + 16) * catalog.length)];
      const footprint = Math.max(asset.dimensions.width, asset.dimensions.depth);
      const scaleXZ = Math.min(1, 0.83 / footprint);
      grid.push({
        x,
        z,
        asset,
        scaleXZ,
        scaleY: scaleXZ * height,
        rotationY: Math.floor(seededValue(x + 12, z + 44) * 4) * QUARTER_TURN,
      });
    }
  }

  return grid;
}
