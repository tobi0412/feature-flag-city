const fs = require('fs');
const path = require('path');

const modelsDir = path.join(__dirname, 'public', 'models');
const files = fs.readdirSync(modelsDir).filter(f => f.endsWith('.glb'));

console.log('Model Dimensions (Width x Height x Depth):');

for (const file of files) {
  const filePath = path.join(modelsDir, file);
  const buffer = fs.readFileSync(filePath);
  
  // Read GLB header
  const magic = buffer.readUInt32LE(0);
  if (magic !== 0x46546C67) continue; // Not a GLB
  
  // Read Chunk 0
  const chunkLength = buffer.readUInt32LE(12);
  const chunkType = buffer.readUInt32LE(16);
  if (chunkType !== 0x4E4F534A) continue; // Not JSON
  
  const jsonString = buffer.toString('utf8', 20, 20 + chunkLength);
  const gltf = JSON.parse(jsonString);
  
  // Find position accessor for the first primitive of the first mesh
  if (!gltf.meshes || !gltf.meshes[0] || !gltf.meshes[0].primitives) continue;
  
  const positionAccessorIndex = gltf.meshes[0].primitives[0].attributes.POSITION;
  if (positionAccessorIndex === undefined) continue;
  
  const accessor = gltf.accessors[positionAccessorIndex];
  if (!accessor.min || !accessor.max) continue;
  
  const width = (accessor.max[0] - accessor.min[0]).toFixed(2);
  const height = (accessor.max[1] - accessor.min[1]).toFixed(2);
  const depth = (accessor.max[2] - accessor.min[2]).toFixed(2);
  
  console.log(`${file}: ${width} x ${height} x ${depth} units`);
}
