const LANE_OFFSET = 0.18;
const TURN_RADIUS = 0.19;
const TURN_LENGTH = TURN_RADIUS * Math.PI / 2;

// Adjacent blocks use opposite lanes. The larger center loop skirts the plaza.
const BLOCKS = [
  [-12, -12, -4, -8], [-4, -12, 0, -8], [0, -12, 8, -8], [8, -12, 12, -4],
  [-12, -8, -8, -4], [-8, -8, 0, -4], [0, -8, 8, -4],
  [-12, -4, -8, 0], [-8, -4, -4, 4], [-4, -4, 4, 4],
  [4, -4, 8, 0], [8, -4, 12, 4], [-12, 0, -8, 4], [4, 0, 8, 4],
  [-12, 4, -4, 8], [-4, 4, 0, 8], [0, 4, 4, 12], [4, 4, 12, 8],
  [-12, 8, -8, 12], [-8, 8, 0, 12], [4, 8, 8, 12], [8, 8, 12, 12],
];

function hasRoads(roads, [west, north, east, south]) {
  for (let x = west; x <= east; x++) {
    if (!roads.has(`${x},${north}`) || !roads.has(`${x},${south}`)) return false;
  }
  for (let z = north + 1; z < south; z++) {
    if (!roads.has(`${west},${z}`) || !roads.has(`${east},${z}`)) return false;
  }
  return true;
}

function createRoute([west, north, east, south]) {
  west += LANE_OFFSET;
  north += LANE_OFFSET;
  east -= LANE_OFFSET;
  south -= LANE_OFFSET;
  const horizontalLength = east - west - 2 * TURN_RADIUS;
  const verticalLength = south - north - 2 * TURN_RADIUS;
  return {
    length: 2 * (horizontalLength + verticalLength + 2 * TURN_LENGTH),
    streets: [
      { x: west + TURN_RADIUS, z: north, dx: 1, dz: 0, length: horizontalLength },
      { x: east, z: north + TURN_RADIUS, dx: 0, dz: 1, length: verticalLength },
      { x: east - TURN_RADIUS, z: south, dx: -1, dz: 0, length: horizontalLength },
      { x: west, z: south - TURN_RADIUS, dx: 0, dz: -1, length: verticalLength },
    ],
  };
}

export function createTrafficRoutes(grid) {
  const roads = new Set(grid.filter(tile => tile.asset.pkg === 'kenney-roads').map(({ x, z }) => `${x},${z}`));
  return BLOCKS.filter(block => hasRoads(roads, block)).map(createRoute);
}

export function sampleTrafficRoute(route, distance, pose) {
  let remaining = distance % route.length;
  for (const { x, z, dx, dz, length } of route.streets) {
    if (remaining < length) {
      pose.x = x + dx * remaining;
      pose.z = z + dz * remaining;
      pose.yaw = Math.atan2(dx, dz);
      return;
    }

    remaining -= length;
    if (remaining < TURN_LENGTH) {
      const angle = remaining / TURN_RADIUS;
      const forward = length + Math.sin(angle) * TURN_RADIUS;
      const right = (1 - Math.cos(angle)) * TURN_RADIUS;
      pose.x = x + dx * forward - dz * right;
      pose.z = z + dz * forward + dx * right;
      pose.yaw = Math.atan2(dx, dz) - angle;
      return;
    }

    remaining -= TURN_LENGTH;
  }
}
