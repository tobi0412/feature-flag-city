import cityAssets from '../data/city-assets.json';

function createLayoutGrid(size = 45) {
  const grid = Array.from({ length: size }, () => Array(size).fill('N'));
  const center = Math.floor(size / 2); // 22
  const coreRadius = 14; 
  
  // Pass 1: Generate layout structure
  for (let z = 0; z < size; z++) {
    for (let x = 0; x < size; x++) {
      if (x === center && z === center) {
        grid[z][x] = 'C'; 
        continue;
      }
      
      const rx = Math.abs(x - center);
      const rz = Math.abs(z - center);
      const inCore = rx <= coreRadius && rz <= coreRadius;
      
      if (inCore) {
        const isGridRoad = (rx % 4 === 2) || (rz % 4 === 2);
        if (isGridRoad) {
           grid[z][x] = 'R'; 
        } else {
           grid[z][x] = 'B'; 
        }
      } else {
        const ringRadius = 20;
        
        if (rx > ringRadius || rz > ringRadius) {
          const dot = x * 12.9898 + z * 78.233;
          const seedHash = Math.abs(Math.sin(dot) * 43758.5453);
          const r = seedHash - Math.floor(seedHash);
          
          if (r < 0.05) {
            grid[z][x] = 'L'; // Occasional isolated house
          } else {
            grid[z][x] = 'N'; // Deep nature
          }
          continue;
        }

        const isRingRoad = (rx === ringRadius) || (rz === ringRadius);
        const isRuralRoad = (rx % 8 === 2) || (rz % 8 === 2);
        
        if (isRingRoad) {
           grid[z][x] = 'R'; 
        } else if (rx % 8 === 2 && rz % 8 === 2) {
           grid[z][x] = 'O'; // Roundabout
        } else if (isRuralRoad) {
           grid[z][x] = 'R';
        } else {
           const adjacentToRuralRoad = ((rx % 8 === 1 || rx % 8 === 3) && rz % 8 !== 2) || ((rz % 8 === 1 || rz % 8 === 3) && rx % 8 !== 2);
           const adjacentToRingRoad = (rx === ringRadius - 1) || (rz === ringRadius - 1);
           
           if (adjacentToRuralRoad || adjacentToRingRoad) {
             const dot = x * 12.9898 + z * 78.233;
             const seedHash = Math.abs(Math.sin(dot) * 43758.5453);
             const r = seedHash - Math.floor(seedHash);
             
             if (r < 0.85) {
               grid[z][x] = 'L'; // Suburb house
             } else {
               grid[z][x] = 'N'; // Empty field/trees
             }
           } else {
             const dot = x * 12.9898 + z * 78.233;
             const seedHash = Math.abs(Math.sin(dot) * 43758.5453);
             const r = seedHash - Math.floor(seedHash);
             
             if (r < 0.15) {
               grid[z][x] = 'L'; // Occasional isolated house
             } else {
               grid[z][x] = 'N'; // Deep nature
             }
           }
        }
      }
    }
  }
  
  // Pass 2: Process large assets to reserve 3x3 footprint placeholders
  for (let z = 1; z < size - 1; z++) {
    for (let x = 1; x < size - 1; x++) {
      if (grid[z][x] === 'O' || grid[z][x] === 'C') {
        // Reserve 8 surrounding tiles so nothing clips into the 3x3 massive assets
        grid[z-1][x-1] = 'P'; grid[z-1][x] = 'P'; grid[z-1][x+1] = 'P';
        grid[z][x-1] = 'P';                       grid[z][x+1] = 'P';
        grid[z+1][x-1] = 'P'; grid[z+1][x] = 'P'; grid[z+1][x+1] = 'P';
      }
    }
  }
  
  return grid.map(row => row.join(''));
}

const layoutGrid = createLayoutGrid(45);

const pickRandom = (arr, seed) => {
  if (!arr || arr.length === 0) return null;
  const index = Math.abs(seed) % arr.length;
  return arr[index];
};

export function generateCityGrid(gridSize = 7, spacing = 1.0) {
  // We no longer strictly filter buildings because we will automatically scale down larger ones to fit the 1x1 grid.
  const addPkg = (pkgName, arr) => arr.map(a => ({ ...a, pkg: pkgName }));

  const assets = {
    road: addPkg('kenney-roads', cityAssets.packages.find(p => p.packageId === 'kenney-roads')?.assets.filter(a => a.category === 'road') || []),
    industrial: addPkg('kenney-industrial-city', cityAssets.packages.find(p => p.packageId === 'kenney-industrial-city')?.assets.filter(a => a.category === 'industrial-building') || []),
    skyscraper: addPkg('kenney-city-kit', cityAssets.packages.find(p => p.packageId === 'kenney-city-kit')?.assets.filter(a => a.category === 'skyscraper') || []),
    building: addPkg('kenney-city-kit', cityAssets.packages.find(p => p.packageId === 'kenney-city-kit')?.assets.filter(a => a.category === 'standard') || []),
    nature: addPkg('kenney-nature', cityAssets.packages.find(p => p.packageId === 'kenney-nature')?.assets.filter(a => a.filename.startsWith('tree_') || a.filename.startsWith('plant_')) || []),
    suburb: addPkg('kenney-suburb-city', cityAssets.packages.find(p => p.packageId === 'kenney-suburb-city')?.assets.filter(a => a.category === 'suburb-building') || []),
  };
  
  const basicRoad = assets.road.find(a => a.filename === 'road-crossroad.glb') || assets.road[0];
  const grassTile = cityAssets.packages.find(p => p.packageId === 'kenney-nature')?.assets.find(a => a.filename === 'ground_grass.glb');

  const grid = [];
  
  const isRoad = (r, c, orig_r, orig_c) => {
    if (r < 0 || r >= layoutGrid.length || c < 0 || c >= layoutGrid[0].length) return false;
    const type = layoutGrid[r][c];
    if (type === 'R' || type === 'C' || type === 'O') return true;
    if (type === 'P') {
      let center_r = -1, center_c = -1;
      for (let i = -1; i <= 1; i++) {
        for (let j = -1; j <= 1; j++) {
          if (r+i >= 0 && r+i < layoutGrid.length && c+j >= 0 && c+j < layoutGrid[0].length) {
            if (layoutGrid[r+i][c+j] === 'O' || layoutGrid[r+i][c+j] === 'C') {
              center_r = r+i;
              center_c = c+j;
            }
          }
        }
      }
      if (center_r !== -1) {
        return (orig_r === center_r || orig_c === center_c);
      }
    }
    return false;
  };

  const getRoadAsset = (z, x) => {
    const n = isRoad(z - 1, x, z, x);
    const s = isRoad(z + 1, x, z, x);
    const e = isRoad(z, x + 1, z, x);
    const w = isRoad(z, x - 1, z, x);
    
    const count = (n ? 1 : 0) + (s ? 1 : 0) + (e ? 1 : 0) + (w ? 1 : 0);
    
    let filename = 'road-crossroad.glb';
    let rot = 0;
    
    if (count === 0 || count === 1) {
      filename = 'road-end.glb';
      if (n) rot = Math.PI / 2;
      if (s) rot = -Math.PI / 2;
      if (e) rot = 0;
      if (w) rot = Math.PI;
    } else if (count === 2) {
      if (n && s) {
        filename = 'road-straight.glb';
        rot = Math.PI / 2;
      } else if (e && w) {
        filename = 'road-straight.glb';
        rot = 0;
      } else {
        filename = 'road-bend.glb'; 
        if (n && e) rot = Math.PI;
        else if (e && s) rot = Math.PI / 2;
        else if (s && w) rot = 0;
        else if (w && n) rot = -Math.PI / 2;
      }
    } else if (count === 3) {
      filename = 'road-intersection.glb';
      if (n && e && s) rot = Math.PI / 2;
      else if (e && s && w) rot = 0;
      else if (s && w && n) rot = -Math.PI / 2;
      else if (w && n && e) rot = Math.PI;
    } else {
      filename = 'road-crossroad.glb';
    }
    
    return { asset: assets.road.find(a => a.filename === filename) || basicRoad, rot };
  };

  for (let z = 0; z < layoutGrid.length; z++) {
    for (let x = 0; x < layoutGrid[z].length; x++) {
      const type = layoutGrid[z][x];
      
      const gridCenter = Math.floor(layoutGrid.length / 2);
      const worldX = (x - gridCenter) * spacing;
      const worldZ = (z - gridCenter) * spacing;
      let isCenter = false;
      let asset = null;
      
      // Use a proper 2D spatial hash to completely eliminate diagonal banding patterns
      const dot = x * 12.9898 + z * 78.233;
      const seedHash = Math.abs(Math.sin(dot) * 43758.5453);
      const seed = Math.floor(seedHash * 1000000);
      
      let rotationY = (seed % 4) * (Math.PI / 2);
      let scaleY = 1.0;
      
      let currentType = type;
      
      // Break up the monotonous block layout by organically mixing building types in non-road areas
      // IMPORTANT: Only override 'B' (city blocks). Leave 'N' (rural perimeter) as purely nature!
      if (type === 'B') {
        // Simple seeded random between 0 and 1
        const r = (Math.abs(seed * 9301 + 49297) % 233280) / 233280;
        
        if (r < 0.15) currentType = 'N'; // 15% parks/nature
        else if (r < 0.35) currentType = 'S'; // 20% skyscrapers
        else if (r < 0.55) currentType = 'I'; // 20% industrial
        else currentType = 'B'; // 45% standard buildings
      }
      
      switch (currentType) {
        case 'C':
          asset = null; 
          isCenter = true;
          break;
        case 'R': {
          const roadInfo = getRoadAsset(z, x);
          asset = roadInfo.asset;
          rotationY = roadInfo.rot;
          break;
        }
        case 'O':
          asset = assets.road.find(a => a.filename === 'road-roundabout.glb') || basicRoad;
          rotationY = 0; 
          break;
        case 'P':
          asset = null; // Placeholder renders nothing, reserves space
          break;
        case 'L':
          asset = pickRandom(assets.suburb, seed);
          scaleY = 0.8 + ((seed % 5) * 0.1); // Small variance for suburbs
          break;
        case 'I':
          asset = pickRandom(assets.industrial, seed);
          scaleY = 0.8 + ((seed % 10) * 0.08); // 0.8x to 1.5x
          break;
        case 'S':
          asset = pickRandom(assets.skyscraper, seed);
          scaleY = 0.9 + ((seed % 15) * 0.1); // 0.9x to 2.3x
          break;
        case 'B':
          asset = pickRandom(assets.building, seed);
          scaleY = 0.85 + ((seed % 8) * 0.1); // 0.85x to 1.55x
          break;
        case 'N':
          // Give rural areas a 50% chance of being completely empty (open grassy fields)
          // to make it feel sprawling rather than a densely packed wall of trees
          if ((seed % 10) < 5) {
            asset = null;
          } else {
            asset = pickRandom(assets.nature, seed);
          }
          break;
      }

      let scaleXZ = 1.0;
      if (currentType === 'O') {
        scaleXZ = 1.0; // Roundabouts render at true 3x3 size!
      } else if (asset && asset.gridFootprint) {
        const maxF = Math.max(asset.gridFootprint[0], asset.gridFootprint[1]);
        if (maxF > 1.0) {
          scaleXZ = 1.0 / maxF;
        }
      }

      if (isCenter || asset) {
        grid.push({
          id: `${x}-${z}`,
          x, z,
          worldX, worldZ,
          rotationY,
          scaleY,
          scaleXZ,
          isCenter,
          asset
        });
      }
    }
  }
  
  return { grid, grassTile };
}
