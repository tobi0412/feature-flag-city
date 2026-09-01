const fs = require('fs');
const path = require('path');

const modelsDir = path.join(__dirname, 'public', 'models');
const outputDir = path.join(__dirname, 'src', 'data');
const outputFile = path.join(outputDir, 'city-assets.json');

if (!fs.existsSync(outputDir)) {
  fs.mkdirSync(outputDir, { recursive: true });
}

const files = fs.readdirSync(modelsDir).filter(f => f.endsWith('.glb'));

const packagesMap = {
  'kenney-city-kit': { packageId: 'kenney-city-kit', packageName: 'Kenney City Kit', author: 'Kenney', assets: [] },
  'kenney-roads': { packageId: 'kenney-roads', packageName: 'Kenney Roads Kit', author: 'Kenney', assets: [] },
  'kenney-industrial-city': { packageId: 'kenney-industrial-city', packageName: 'Kenney Industrial City', author: 'Kenney', assets: [] },
  'kenney-nature': { packageId: 'kenney-nature', packageName: 'Kenney Nature Kit', author: 'Kenney', assets: [] },
  'kenney-suburb-city': { packageId: 'kenney-suburb-city', packageName: 'Kenney Suburb City', author: 'Kenney', assets: [] }
};

function getAssetInfo(filename) {
  // Suburb Kit items
  if (filename.startsWith('suburb-')) {
    if (filename.includes('building')) return { pkg: 'kenney-suburb-city', category: 'suburb-building', description: 'Suburb building' };
    if (filename.includes('tree') || filename.includes('planter')) return { pkg: 'kenney-suburb-city', category: 'suburb-nature', description: 'Suburb nature' };
    if (filename.includes('path') || filename.includes('driveway')) return { pkg: 'kenney-suburb-city', category: 'suburb-path', description: 'Suburb path/driveway' };
    if (filename.includes('fence')) return { pkg: 'kenney-suburb-city', category: 'suburb-fence', description: 'Suburb fence' };
    return { pkg: 'kenney-suburb-city', category: 'suburb-prop', description: 'Suburb prop' };
  }

  // Industrial Kit items
  if (filename.startsWith('industrial-')) {
    if (filename.includes('chimney') || filename.includes('detail')) return { pkg: 'kenney-industrial-city', category: 'detail', description: 'Industrial detail/attachment' };
    return { pkg: 'kenney-industrial-city', category: 'industrial-building', description: 'Industrial building' };
  }
  
  // Road kit items
  if (filename.startsWith('road-') && !filename.startsWith('road-sign')) return { pkg: 'kenney-roads', category: 'road', description: 'Road tile/segment' };
  if (filename.startsWith('light-') || filename.startsWith('traffic-')) return { pkg: 'kenney-roads', category: 'lighting', description: 'Street lighting/traffic signal' };
  if (filename.startsWith('sign-') || filename.startsWith('road-sign')) return { pkg: 'kenney-roads', category: 'signage', description: 'Street/highway sign' };
  if (filename.startsWith('construction-') || filename.startsWith('dumpster')) return { pkg: 'kenney-roads', category: 'prop', description: 'Street prop' };
  if (filename.startsWith('electricity-')) return { pkg: 'kenney-roads', category: 'utility', description: 'Utility pole/wires' };
  if (filename.startsWith('bridge-')) return { pkg: 'kenney-roads', category: 'bridge', description: 'Bridge segment/pillar' };
  if (filename.startsWith('tile-')) return { pkg: 'kenney-roads', category: 'tile', description: 'Terrain tile' };

  // City Kit items
  if (filename.startsWith('building-skyscraper')) return { pkg: 'kenney-city-kit', category: 'skyscraper', description: 'Tall skyscraper building' };
  if (filename.startsWith('low-detail-building-wide')) return { pkg: 'kenney-city-kit', category: 'background-wide', description: 'Wide low-detail background building' };
  if (filename.startsWith('low-detail-building')) return { pkg: 'kenney-city-kit', category: 'background', description: 'Low-detail background building' };
  if (filename.startsWith('detail-')) return { pkg: 'kenney-city-kit', category: 'detail', description: 'Building attachment/detail' };
  if (filename === 'tower.glb') return { pkg: 'kenney-city-kit', category: 'landmark', description: 'Central landmark tower' };
  if (filename.startsWith('building-')) return { pkg: 'kenney-city-kit', category: 'standard', description: 'Standard city building' };
  
  // Nature kit items
  const isNature = filename.includes('_') || ['bed', 'canoe', 'grass', 'log', 'sign', 'tent'].some(p => filename.startsWith(p));
  if (isNature || !filename.includes('-')) {
    if (filename.startsWith('tree_') || filename.startsWith('plant_')) return { pkg: 'kenney-nature', category: 'vegetation', description: 'Tree/Plant' };
    if (filename.startsWith('rock_') || filename.startsWith('stone_') || filename.startsWith('cliff_')) return { pkg: 'kenney-nature', category: 'terrain', description: 'Rock/Cliff' };
    if (filename.startsWith('ground_') || filename.startsWith('path_')) return { pkg: 'kenney-nature', category: 'path', description: 'Ground Path' };
    if (filename.startsWith('flower_') || filename.startsWith('mushroom_') || filename.startsWith('grass') || filename.startsWith('crop_') || filename.startsWith('crops_')) return { pkg: 'kenney-nature', category: 'flora', description: 'Small flora/crops' };
    return { pkg: 'kenney-nature', category: 'prop', description: 'Nature prop' };
  }

  return { pkg: 'kenney-city-kit', category: 'other', description: 'Miscellaneous asset' };
}

for (const file of files) {
  const filePath = path.join(modelsDir, file);
  const buffer = fs.readFileSync(filePath);
  
  const magic = buffer.readUInt32LE(0);
  if (magic !== 0x46546C67) continue; 
  
  const chunkLength = buffer.readUInt32LE(12);
  const chunkType = buffer.readUInt32LE(16);
  if (chunkType !== 0x4E4F534A) continue;
  
  const jsonString = buffer.toString('utf8', 20, 20 + chunkLength);
  const gltf = JSON.parse(jsonString);
  
  if (!gltf.meshes || !gltf.meshes[0] || !gltf.meshes[0].primitives) continue;
  const posIndex = gltf.meshes[0].primitives[0].attributes.POSITION;
  if (posIndex === undefined) continue;
  
  const accessor = gltf.accessors[posIndex];
  if (!accessor.min || !accessor.max) continue;
  
  const width = parseFloat((accessor.max[0] - accessor.min[0]).toFixed(2));
  const height = parseFloat((accessor.max[1] - accessor.min[1]).toFixed(2));
  const depth = parseFloat((accessor.max[2] - accessor.min[2]).toFixed(2));
  
  const id = file.replace('.glb', '');
  const info = getAssetInfo(file);
  
  packagesMap[info.pkg].assets.push({
    id,
    filename: file,
    category: info.category,
    description: `${info.description} (${id})`,
    dimensions: { width, height, depth },
    gridFootprint: [Math.ceil(width * 2) / 2, Math.ceil(depth * 2) / 2]
  });
}

const jsonStructure = {
  version: "1.2",
  packages: Object.values(packagesMap).filter(p => p.assets.length > 0)
};

fs.writeFileSync(outputFile, JSON.stringify(jsonStructure, null, 2), 'utf-8');
console.log(`Successfully updated JSON. Packages: ${jsonStructure.packages.length}, Total Assets: ${jsonStructure.packages.reduce((acc, p) => acc + p.assets.length, 0)}`);
