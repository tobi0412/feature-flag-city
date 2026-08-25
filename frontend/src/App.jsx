import React, { Suspense } from 'react';
import { Canvas } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { useStore } from './store';
import { initWebSocket } from './wsclient';

// Initialize the WebSocket client outside of React rendering
// to avoid reconnects on re-renders.
// In a real app this would be in main.jsx or a useEffect with an empty dep array.
let wsInitialized = false;

export function HUD() {
  const latencyMs = useStore(state => state.latencyMs);
  const serverId = useStore(state => state.serverId);

  return (
    <div style={{
      position: 'absolute', top: 10, left: 10, zIndex: 10,
      background: 'rgba(0,0,0,0.7)', color: 'white', padding: '10px',
      fontFamily: 'monospace', borderRadius: '5px'
    }}>
      <div>Status: Connected</div>
      <div>Server: {serverId || 'connecting...'}</div>
      <div>Latency: {latencyMs}ms</div>
    </div>
  );
}

export function CentralTower() {
  const showTower = useStore(state => state.flags.show_central_tower);
  const { scene } = useGLTF('/models/tower.glb');
  
  if (!showTower) return null;

  return <primitive object={scene} />;
}

export default function App() {
  if (!wsInitialized) {
    initWebSocket();
    wsInitialized = true;
  }

  const nightMode = useStore(state => state.flags.night_mode);

  return (
    <div style={{ width: '100vw', height: '100vh', background: nightMode ? '#111' : '#87CEEB' }}>
      <HUD />
      <Canvas camera={{ position: [0, 5, 10], fov: 50 }}>
        <ambientLight intensity={nightMode ? 0.2 : 0.8} />
        <directionalLight position={[10, 10, 5]} intensity={nightMode ? 0.5 : 1} />
        <Suspense fallback={
          <mesh>
            <boxGeometry args={[1, 1, 1]} />
            <meshStandardMaterial wireframe color="red" />
          </mesh>
        }>
          <CentralTower />
        </Suspense>
      </Canvas>
    </div>
  );
}
