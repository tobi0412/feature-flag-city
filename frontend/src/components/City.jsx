import React, { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, useGLTF, useTexture } from '@react-three/drei';
import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Object3D,
  SRGBColorSpace,
} from 'three';
import { useStore } from '../store';
import { CITY_RADIUS, CORNER_CUT, generateCityGrid } from '../utils/cityGenerator';
import Traffic from './Traffic';
import './City.css';

const CAMERA_POSITION = [37, 32, 44];
const CAMERA_TARGET = [0, -1.4, 0];
const CITY_GRID = generateCityGrid();
const CITY_MODELS = new Map();
for (const item of CITY_GRID) {
  const url = `/models/${item.asset.filename}`;
  if (!CITY_MODELS.has(url)) CITY_MODELS.set(url, []);
  CITY_MODELS.get(url).push(item);
}
const MODEL_URLS = [...CITY_MODELS.keys()];
const ATLAS_URLS = {
  'kenney-city-kit': '/models/variation-a.png',
  'kenney-roads': '/models/roads-variation-a.png',
  'kenney-industrial-city': '/models/industrial-variation-a.png',
  'kenney-suburb-city': '/models/suburb-variation-a.png',
};

function resolveModelTextures(loader) {
  loader.manager.setURLModifier(url => (
    url === '/models/Textures/colormap.png' ? ATLAS_URLS['kenney-city-kit'] : url
  ));
}

function InstancedModel({ geometry, material, matrices, isRoad }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    matrices.forEach((matrix, index) => ref.current.setMatrixAt(index, matrix));
    ref.current.instanceMatrix.needsUpdate = true;
    ref.current.computeBoundingSphere();
  }, [matrices]);

  return (
    <instancedMesh
      ref={ref}
      args={[geometry, material, matrices.length]}
      castShadow={!isRoad}
      receiveShadow
      dispose={null}
    />
  );
}

function Districts() {
  const models = useGLTF(MODEL_URLS, false, false, resolveModelTextures);
  const atlases = useTexture(ATLAS_URLS);

  const batches = useMemo(() => {
    for (const texture of Object.values(atlases)) {
      texture.flipY = false;
      texture.colorSpace = SRGBColorSpace;
      texture.needsUpdate = true;
    }

    const transform = new Object3D();
    return models.flatMap(({ scene }, index) => {
      const tiles = CITY_MODELS.get(MODEL_URLS[index]);
      const atlas = atlases[tiles[0].asset.pkg];
      const isRoad = tiles[0].asset.pkg === 'kenney-roads';
      const meshes = [];

      scene.updateMatrixWorld(true);
      scene.traverse(mesh => {
        if (!mesh.isMesh) return;

        const material = mesh.material.clone();
        material.metalness = 0;
        if (atlas) {
          material.map = atlas;
          material.color.setHex(0xffffff);
        }
        const matrices = tiles.map(tile => {
          transform.position.set(tile.x, 0, tile.z);
          transform.rotation.y = tile.rotationY;
          transform.scale.set(tile.scaleXZ, tile.scaleY, tile.scaleXZ);
          transform.updateMatrix();
          return transform.matrix.clone().multiply(mesh.matrixWorld);
        });
        meshes.push({ geometry: mesh.geometry, material, matrices, isRoad, key: mesh.uuid });
      });

      return meshes;
    });
  }, [models, atlases]);

  useEffect(() => () => batches.forEach(({ material }) => material.dispose()), [batches]);

  return batches.map(({ key, ...batch }) => <InstancedModel key={key} {...batch} />);
}

const terrainRings = [
  { height: -0.025, radius: 1, roughness: 0 },
  { height: -0.37, radius: 1.02, roughness: 0.12 },
  { height: -1.45, radius: 0.97, roughness: 0.44 },
  { height: -3.55, radius: 0.82, roughness: 0.88 },
  { height: -5.9, radius: 0.63, roughness: 1.06 },
  { height: -8.55, radius: 0.37, roughness: 1.18 },
  { height: -10.25, radius: 0.14, roughness: 0.6 },
];

function createTerrain() {
  const extent = CITY_RADIUS + 0.65;
  const corner = extent - CORNER_CUT;
  const perimeter = [
    [-corner, -extent], [0, -extent], [corner, -extent], [extent, -corner],
    [extent, 0], [extent, corner], [corner, extent], [0, extent],
    [-corner, extent], [-extent, corner], [-extent, 0], [-extent, -corner],
  ];
  const vertices = terrainRings.map(({ height, radius, roughness }, layer) => (
    perimeter.map(([x, z], index) => [
      x * radius + Math.sin(index * 7 + layer) * roughness + layer * 0.2,
      height + Math.sin(index * 13 - layer) * roughness,
      z * radius + Math.cos(index * 5 - layer) * roughness,
    ])
  ));
  const ground = new Color('#8aaf80');
  const rock = new Color();
  const positions = [];
  const colors = [];

  function triangle(a, b, c, color) {
    positions.push(...a, ...b, ...c);
    for (let i = 0; i < 3; i++) colors.push(color.r, color.g, color.b);
  }

  const lastLayer = vertices.length - 1;
  for (let index = 0; index < perimeter.length; index++) {
    const next = (index + 1) % perimeter.length;
    triangle([0, terrainRings[0].height, 0], vertices[0][next], vertices[0][index], ground);

    for (let layer = 0; layer < lastLayer; layer++) {
      const top = vertices[layer];
      const bottom = vertices[layer + 1];
      rock.set(layer === 0 ? '#799a69' : layer < 3 ? '#aa8f77' : '#826f69');
      rock.multiplyScalar(0.8 + 0.34 * Math.abs(Math.sin(index * 4.2 + layer)));
      triangle(top[index], top[next], bottom[index], rock);
      rock.multiplyScalar(0.86 + 0.23 * Math.abs(Math.cos(index * 3.7 - layer)));
      triangle(top[next], bottom[next], bottom[index], rock);
    }

    triangle(vertices[lastLayer][index], vertices[lastLayer][next], [1.2, -10.6, 0], rock);
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}

function Terrain() {
  const geometry = useMemo(() => createTerrain(), []);

  return (
    <mesh geometry={geometry} receiveShadow>
      <meshStandardMaterial vertexColors roughness={0.92} />
    </mesh>
  );
}

function Plaza({ night }) {
  return (
    <group>
      <mesh position={[0, 0.005, 0]} receiveShadow>
        <boxGeometry args={[3, 0.05, 3]} />
        <meshStandardMaterial color="#c7b6a0" roughness={0.96} />
      </mesh>
      <mesh position={[0, 0.06, 0]} receiveShadow>
        <cylinderGeometry args={[1.02, 1.07, 0.12, 8]} />
        <meshStandardMaterial color="#ece1ce" roughness={0.83} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.125, 0]}>
        <ringGeometry args={[0.84, 0.87, 8]} />
        <meshStandardMaterial color="#0d7e75" emissive="#25d8b2" emissiveIntensity={night ? 1.6 : 0.16} />
      </mesh>
      {[[-1.11, -1.11], [-1.11, 1.11], [1.11, -1.11], [1.11, 1.11]].map(([x, z]) => (
        <group key={`${x},${z}`} position={[x, 0.05, z]}>
          <mesh position={[0, 0.21, 0]} castShadow>
            <cylinderGeometry args={[0.035, 0.05, 0.42, 6]} />
            <meshStandardMaterial color="#334b50" />
          </mesh>
          <mesh position={[0, 0.44, 0]}>
            <boxGeometry args={[0.17, 0.1, 0.17]} />
            <meshStandardMaterial color="#ffebbd" emissive="#ffc975" emissiveIntensity={night ? 1.8 : 0} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

const TOWER_STOREYS = Array.from({ length: 10 }, (_, index) => 0.8 + index * 0.46);

function CentralTower({ night }) {
  return (
    <group position={[0, 0.13, 0]} scale={[1, 1.31, 1]}>
      <mesh position={[0, 0.24, 0]} castShadow>
        <boxGeometry args={[1.38, 0.48, 1.38]} />
        <meshStandardMaterial color="#466466" />
      </mesh>
      <mesh position={[0, 2.72, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.92, 4.93, 0.92]} />
        <meshStandardMaterial color="#366470" />
      </mesh>
      {TOWER_STOREYS.map((height, index) => (
        <mesh key={height} position={[0, height, 0]}>
          <boxGeometry args={[0.934, 0.21, 0.934]} />
          <meshStandardMaterial
            color={night ? '#65ceb9' : '#a1c8bf'}
            emissive={index % 3 === 0 ? '#ffe4ad' : '#3dc6b0'}
            emissiveIntensity={night ? 0.9 : 0.04}
          />
        </mesh>
      ))}
      <mesh position={[0, 5.27, 0]} castShadow>
        <cylinderGeometry args={[0.49, 0.67, 0.36, 4, 1, false, Math.PI / 4]} />
        <meshStandardMaterial color="#e0d8bd" />
      </mesh>
      <mesh position={[0, 5.73, 0]}>
        <cylinderGeometry args={[0.035, 0.065, 0.64, 6]} />
        <meshStandardMaterial color="#e7be79" />
      </mesh>
      <mesh position={[0, 6.08, 0]}>
        <octahedronGeometry args={[0.12]} />
        <meshStandardMaterial color="#99f9d3" emissive="#50e9be" emissiveIntensity={night ? 3 : 0.6} />
      </mesh>
    </group>
  );
}

const RAIN_DROPS = 1800;
const RAIN_VOLUME_HEIGHT = 18;
const RAIN_LENGTH = 0.48;

function Rain() {
  const lines = useRef(null);
  const geometry = useMemo(() => {
    const points = new Float32Array(RAIN_DROPS * 6);
    let seed = 80174;
    const random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    for (let index = 0; index < points.length; index += 6) {
      const x = (random() - 0.5) * 60;
      const y = random() * RAIN_VOLUME_HEIGHT;
      const z = (random() - 0.5) * 60;
      points.set([x, y, z, x + 0.12, y - RAIN_LENGTH, z + 0.06], index);
    }
    const result = new BufferGeometry();
    result.setAttribute('position', new Float32BufferAttribute(points, 3));
    return result;
  }, []);

  useFrame((_, delta) => {
    const attribute = lines.current.geometry.attributes.position;
    const points = attribute.array;
    for (let index = 0; index < points.length; index += 6) {
      let y = points[index + 1] - Math.min(delta, 0.05) * 14;
      if (y < -1) y += RAIN_VOLUME_HEIGHT;
      points[index + 1] = y;
      points[index + 4] = y - RAIN_LENGTH;
    }
    attribute.needsUpdate = true;
  });

  return (
    <lineSegments ref={lines} geometry={geometry}>
      <lineBasicMaterial color="#9edaff" transparent opacity={0.58} depthWrite={false} />
    </lineSegments>
  );
}

function CameraControls() {
  const controls = useRef(null);
  const previousFit = useRef(0);
  const { width, height } = useThree(state => state.size);
  const fitZoom = Math.min(width / 46, height / 38);

  useLayoutEffect(() => {
    if (!fitZoom) return;

    const camera = controls.current.object;
    camera.zoom = previousFit.current ? camera.zoom * fitZoom / previousFit.current : fitZoom;
    camera.updateProjectionMatrix();
    controls.current.update();
    previousFit.current = fitZoom;
  }, [fitZoom]);

  return (
    <OrbitControls
      ref={controls}
      target={CAMERA_TARGET}
      enableDamping
      dampingFactor={0.08}
      minZoom={fitZoom * 0.65}
      maxZoom={fitZoom * 3.8}
      maxPolarAngle={Math.PI / 2 - 0.04}
      minPolarAngle={0.18}
    />
  );
}

function CityScene({ night, raining, tower, cars, onReady }) {
  const getSceneState = useThree(state => state.get);
  const ready = useRef(false);

  useFrame(() => {
    if (ready.current) return;
    ready.current = true;
    onReady(true);
  });

  useLayoutEffect(() => {
    const { shadowMap } = getSceneState().gl;
    shadowMap.autoUpdate = false;
    shadowMap.needsUpdate = true;
  }, [getSceneState, night, tower]);

  return (
    <>
      <hemisphereLight args={[night ? '#a0bbff' : '#e5f5ff', night ? '#624f78' : '#ad8268', night ? 0.77 : 1.55]} />
      <directionalLight
        color={night ? '#adc7ff' : '#ffead4'}
        intensity={night ? 1.05 : 2.45}
        position={[-20, 33, 18]}
        castShadow
        shadow-mapSize={[1536, 1536]}
        shadow-camera-left={-25}
        shadow-camera-right={25}
        shadow-camera-top={25}
        shadow-camera-bottom={-25}
        shadow-camera-far={85}
        shadow-bias={-0.0003}
        shadow-normalBias={0.025}
      />
      {night && <directionalLight color="#799eff" intensity={0.9} position={[12, 5, -20]} />}
      <Terrain />
      <Districts />
      <Plaza night={night} />
      {tower && <CentralTower night={night} />}
      {raining && <Rain />}
      {cars && <Traffic grid={CITY_GRID} />}
    </>
  );
}

function supportsWebGL() {
  const context = document.createElement('canvas').getContext('webgl2');
  context?.getExtension('WEBGL_lose_context')?.loseContext();
  return Boolean(context);
}

class CityErrorBoundary extends React.Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (this.state.failed) {
      return <p role="status" className="city-scene__status">The city could not load.</p>;
    }
    return this.props.children;
  }
}

export default function City() {
  const night = useStore(state => state.flags.night_mode);
  const raining = useStore(state => state.flags.enable_rain);
  const tower = useStore(state => state.flags.show_central_tower);
  const cars = useStore(state => state.flags.cars);
  const [webGLAvailable] = useState(supportsWebGL);
  const [ready, setReady] = useState(false);

  return (
    <div className={`city-scene${night ? ' city-scene--night' : ''}${raining ? ' city-scene--rain' : ''}`}>
      <div className="city-scene__atmosphere" aria-hidden="true" />
      {webGLAvailable ? (
        <CityErrorBoundary>
          <Canvas
            aria-label="Interactive floating city"
            orthographic
            camera={{ position: CAMERA_POSITION, near: 0.1, far: 170 }}
            frameloop={raining || cars ? 'always' : 'demand'}
            dpr={[1, 1.6]}
            shadows="percentage"
          >
            <CameraControls />
            <Suspense fallback={null}>
              <CityScene night={night} raining={raining} tower={tower} cars={cars} onReady={setReady} />
            </Suspense>
          </Canvas>
          {!ready && <p role="status" className="city-scene__status">Loading city…</p>}
        </CityErrorBoundary>
      ) : (
        <p role="status" className="city-scene__status">WebGL is required to display the city.</p>
      )}
    </div>
  );
}
