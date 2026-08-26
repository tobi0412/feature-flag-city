import React, { Suspense, useRef, useMemo, useEffect } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { useGLTF, ContactShadows, Environment } from '@react-three/drei';
import * as THREE from 'three';
import { useStore } from './store';
import { initWebSocket } from './wsclient';

let wsInitialized = false;

export function HUD() {
  const latencyMs = useStore(state => state.latencyMs);
  const serverId = useStore(state => state.serverId);
  const flags = useStore(state => state.flags);

  return (
    <div style={{
      position: 'absolute', top: 20, left: 20, zIndex: 10,
      background: 'rgba(255, 255, 255, 0.1)',
      backdropFilter: 'blur(12px)',
      WebkitBackdropFilter: 'blur(12px)',
      border: '1px solid rgba(255, 255, 255, 0.2)',
      color: 'white', padding: '20px 30px',
      fontFamily: 'system-ui, -apple-system, sans-serif',
      borderRadius: '16px',
      boxShadow: '0 8px 32px 0 rgba(0, 0, 0, 0.3)',
      minWidth: '250px'
    }}>
      <h2 style={{ margin: '0 0 15px 0', fontSize: '1.2rem', fontWeight: 600, letterSpacing: '1px', textTransform: 'uppercase' }}>City Telemetry</h2>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
        <span style={{ opacity: 0.7 }}>Status</span>
        <span style={{ color: '#4ade80', fontWeight: 'bold' }}>Connected</span>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
        <span style={{ opacity: 0.7 }}>Node ID</span>
        <span style={{ fontFamily: 'monospace' }}>{serverId || '...'}</span>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '20px' }}>
        <span style={{ opacity: 0.7 }}>Latency</span>
        <span style={{ fontFamily: 'monospace' }}>{latencyMs}ms</span>
      </div>
      
      <div style={{ borderTop: '1px solid rgba(255,255,255,0.1)', paddingTop: '15px' }}>
        <div style={{ fontSize: '0.8rem', opacity: 0.5, marginBottom: '10px', textTransform: 'uppercase' }}>Active Flags</div>
        {Object.entries(flags).length === 0 ? (
          <div style={{ opacity: 0.5, fontSize: '0.9rem' }}>No active flags</div>
        ) : (
          Object.entries(flags).map(([key, val]) => (
            <div key={key} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '5px', fontSize: '0.9rem' }}>
              <span>{key}</span>
              <span style={{ color: val ? '#4ade80' : '#f87171' }}>{val.toString()}</span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function Rain() {
  const enableRain = useStore(state => state.flags.enable_rain);
  const count = 3000;
  const mesh = useRef();
  
  const particles = useMemo(() => {
    const temp = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      temp[i * 3] = (Math.random() - 0.5) * 40;     // x
      temp[i * 3 + 1] = Math.random() * 20;         // y
      temp[i * 3 + 2] = (Math.random() - 0.5) * 40; // z
    }
    return temp;
  }, [count]);

  useFrame((state, delta) => {
    if (!enableRain || !mesh.current) return;
    const positions = mesh.current.geometry.attributes.position.array;
    for (let i = 0; i < count; i++) {
      positions[i * 3 + 1] -= delta * 15; // fall down speed
      if (positions[i * 3 + 1] < 0) {
        positions[i * 3 + 1] = 20; // reset to top
      }
    }
    mesh.current.geometry.attributes.position.needsUpdate = true;
  });

  if (!enableRain) return null;

  return (
    <points ref={mesh}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          count={particles.length / 3}
          array={particles}
          itemSize={3}
        />
      </bufferGeometry>
      <pointsMaterial size={0.06} color="#aaccff" transparent opacity={0.5} sizeAttenuation={true} />
    </points>
  );
}

export function StaticCity() {
  const b1 = useGLTF('/models/building-a.glb');
  const b2 = useGLTF('/models/building-b.glb');
  const b3 = useGLTF('/models/building-c.glb');
  const b4 = useGLTF('/models/building-d.glb');
  const models = [b1.scene, b2.scene, b3.scene, b4.scene];
  
  const grid = useMemo(() => {
    const items = [];
    const gridSize = 4;
    const spacing = 3.5;
    for (let x = -gridSize; x <= gridSize; x++) {
      for (let z = -gridSize; z <= gridSize; z++) {
        // Leave the center empty for the dynamic central tower
        if (Math.abs(x) <= 1 && Math.abs(z) <= 1) continue;
        
        // Pseudo-random selection based on coordinates to keep it stable
        const randIndex = Math.abs((x * 7 + z * 13) % models.length);
        const model = models[randIndex].clone();
        
        // Randomize rotation (0, 90, 180, 270 degrees)
        const rotationY = (Math.abs(x * 3 + z * 5) % 4) * (Math.PI / 2);
        
        items.push(
          <primitive 
            key={`${x}-${z}`} 
            object={model} 
            position={[x * spacing, 0, z * spacing]} 
            rotation={[0, rotationY, 0]}
            scale={0.8} 
          />
        );
      }
    }
    return items;
  }, [models]);

  return <>{grid}</>;
}

export function CentralTower() {
  const showTower = useStore(state => state.flags.show_central_tower);
  const { scene } = useGLTF('/models/building-skyscraper-a.glb');
  
  if (!showTower) return null;

  return <primitive object={scene} position={[0, 0, 0]} scale={1.2} />;
}

function SceneController() {
  const nightMode = useStore(state => state.flags.night_mode);
  const { scene } = useFrame((state) => state);
  
  useEffect(() => {
    scene.fog = new THREE.FogExp2(nightMode ? '#0b1021' : '#87CEEB', 0.04);
  }, [nightMode, scene]);

  return null;
}

export default function App() {
  if (!wsInitialized) {
    initWebSocket();
    wsInitialized = true;
  }

  const nightMode = useStore(state => state.flags.night_mode);

  return (
    <div style={{ width: '100vw', height: '100vh', background: nightMode ? '#0b1021' : '#87CEEB', transition: 'background 2s ease' }}>
      <HUD />
      <Canvas camera={{ position: [15, 12, 15], fov: 45 }}>
        <color attach="background" args={[nightMode ? '#0b1021' : '#87CEEB']} />
        <SceneController />
        
        <ambientLight intensity={nightMode ? 0.1 : 0.6} />
        <directionalLight 
          position={[10, 20, 10]} 
          intensity={nightMode ? 0.2 : 1.2} 
          castShadow
        />
        {nightMode && <pointLight position={[0, 5, 0]} intensity={2} color="#4ade80" distance={20} />}

        <Suspense fallback={null}>
          <StaticCity />
          <CentralTower />
          <Rain />
          
          <ContactShadows resolution={1024} scale={50} blur={2} opacity={0.5} far={10} color="#000000" />
          
          {/* Ground Plane */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]}>
            <planeGeometry args={[100, 100]} />
            <meshStandardMaterial color={nightMode ? '#1a1a2e' : '#e2e8f0'} roughness={0.8} />
          </mesh>
        </Suspense>
      </Canvas>
    </div>
  );
}
