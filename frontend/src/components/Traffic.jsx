import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  BoxGeometry,
  Color,
  CylinderGeometry,
  DynamicDrawUsage,
  Float32BufferAttribute,
  Object3D,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createTrafficRoutes, sampleTrafficRoute } from '../utils/trafficRoutes';

const ROAD_SURFACE = 0.01;
const PAINT_COLORS = ['#ff7757', '#4cbeca', '#ffce64', '#ece8da', '#527dba', '#7bc881', '#ea8eaa'];
const CAR_MODELS = [
  { cabinDepth: 0.29, cabinHeight: 0.12, cabinOffset: -0.035 },
  { cabinDepth: 0.38, cabinHeight: 0.15, cabinOffset: -0.065 },
];

function paintVertices(geometry, hex) {
  const { r, g, b } = new Color(hex);
  const colors = new Float32Array(geometry.getAttribute('position').count * 3);
  for (let index = 0; index < colors.length; index += 3) {
    colors[index] = r;
    colors[index + 1] = g;
    colors[index + 2] = b;
  }
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  return geometry;
}

function combine(parts) {
  const geometry = mergeGeometries(parts);
  parts.forEach(part => part.dispose());
  return geometry;
}

function createCarModel({ cabinDepth, cabinHeight, cabinOffset }) {
  const cabinTop = 0.15 + cabinHeight;
  const paint = [
    new RoundedBoxGeometry(0.28, 0.14, 0.58, 1, 0.045).translate(0, 0.112, 0),
    new RoundedBoxGeometry(0.205, 0.032, cabinDepth - 0.077, 1, 0.014)
      .translate(0, cabinTop - 0.005, cabinOffset - 0.004),
  ];
  const cabin = new RoundedBoxGeometry(0.236, cabinHeight, cabinDepth, 1, 0.047)
    .translate(0, cabinTop - cabinHeight / 2, cabinOffset);
  const details = [paintVertices(cabin, '#254654')];
  const lamps = [];
  const tire = new CylinderGeometry(0.056, 0.056, 0.04, 8).toNonIndexed().rotateZ(Math.PI / 2);

  for (const side of [-1, 1]) {
    for (const axle of [-0.172, 0.172]) {
      details.push(paintVertices(tire.clone().translate(side * 0.123, 0.056, axle), '#18232b'));
    }
    const headlight = new BoxGeometry(0.05, 0.03, 0.018).toNonIndexed()
      .translate(side * 0.079, 0.122, 0.285);
    const taillight = new BoxGeometry(0.044, 0.026, 0.018).toNonIndexed()
      .translate(side * 0.082, 0.12, -0.285);
    lamps.push(paintVertices(headlight, '#fff4cb'), paintVertices(taillight, '#e94e49'));
  }
  tire.dispose();

  return { paint: combine(paint), details: combine(details), lamps: combine(lamps) };
}

function CarBatch({ cars, model }) {
  const paint = useRef(null);
  const details = useRef(null);
  const lamps = useRef(null);
  const elapsed = useRef(0);
  const transform = useMemo(() => new Object3D(), []);
  const pose = useMemo(() => ({ x: 0, z: 0, yaw: 0 }), []);
  const geometries = useMemo(() => createCarModel(model), [model]);

  useEffect(() => () => {
    Object.values(geometries).forEach(geometry => geometry.dispose());
  }, [geometries]);

  useLayoutEffect(() => {
    for (const mesh of [paint.current, details.current, lamps.current]) {
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    }
    cars.forEach(({ color }, index) => paint.current.setColorAt(index, color));
    paint.current.instanceColor.needsUpdate = true;
  }, [cars]);

  useFrame((_, delta) => {
    elapsed.current += Math.min(delta, 0.1);
    cars.forEach(({ route, speed, start }, index) => {
      sampleTrafficRoute(route, start + elapsed.current * speed, pose);
      transform.position.set(pose.x, ROAD_SURFACE, pose.z);
      transform.rotation.y = pose.yaw;
      transform.updateMatrix();

      paint.current.setMatrixAt(index, transform.matrix);
      details.current.setMatrixAt(index, transform.matrix);
      lamps.current.setMatrixAt(index, transform.matrix);
    });
    paint.current.instanceMatrix.needsUpdate = true;
    details.current.instanceMatrix.needsUpdate = true;
    lamps.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <>
      <instancedMesh ref={paint} args={[geometries.paint, undefined, cars.length]} frustumCulled={false} receiveShadow>
        <meshStandardMaterial roughness={0.46} />
      </instancedMesh>
      <instancedMesh ref={details} args={[geometries.details, undefined, cars.length]} frustumCulled={false} receiveShadow>
        <meshStandardMaterial vertexColors roughness={0.64} />
      </instancedMesh>
      <instancedMesh ref={lamps} args={[geometries.lamps, undefined, cars.length]} frustumCulled={false}>
        <meshBasicMaterial vertexColors />
      </instancedMesh>
    </>
  );
}

export default function Traffic({ grid }) {
  const batches = useMemo(() => {
    const groups = CAR_MODELS.map(() => []);
    createTrafficRoutes(grid).forEach((route, index) => {
      const speed = 1.55 + (index % 5) * 0.19;
      const firstStart = ((index * 0.618) % 1) * route.length;
      const count = route.length > 22 ? 2 : 1;
      for (let car = 0; car < count; car++) {
        const color = new Color(PAINT_COLORS[(index + car * 3) % PAINT_COLORS.length]);
        const start = firstStart + car * route.length / count;
        groups[(index + car) % CAR_MODELS.length].push({ route, speed, start, color });
      }
    });
    return groups;
  }, [grid]);

  return batches.map((cars, index) => cars.length > 0 && (
    <CarBatch key={index} cars={cars} model={CAR_MODELS[index]} />
  ));
}
