import React, { Suspense, useRef, useMemo, useEffect } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useGLTF, ContactShadows, Environment, OrbitControls, Stars, useTexture } from '@react-three/drei';
import * as THREE from 'three';
import { useStore } from './store';
import { initWebSocket } from './wsclient';

let wsInitialized = false;

export function HUD() {
  const latencyMs = useStore(state => state.latencyMs);
  const serverId = useStore(state => state.serverId);
  const flags = useStore(state => state.flags);
  const nightMode = flags.night_mode;

  return (
    <div style={{
      position: 'absolute', top: 20, left: 20, zIndex: 10,
      background: nightMode ? 'rgba(15, 12, 41, 0.7)' : 'rgba(255, 255, 255, 0.4)',
      backdropFilter: 'blur(16px)',
      WebkitBackdropFilter: 'blur(16px)',
      border: nightMode ? '1px solid rgba(0, 255, 204, 0.3)' : '1px solid rgba(255, 255, 255, 0.4)',
      color: nightMode ? '#e0e0ff' : '#222',
      padding: '20px 30px',
      fontFamily: 'system-ui, -apple-system, sans-serif',
      borderRadius: '16px',
      boxShadow: nightMode ? '0 8px 32px 0 rgba(0, 255, 204, 0.2)' : '0 8px 32px 0 rgba(0, 0, 0, 0.1)',
      minWidth: '250px',
      transition: 'all 1s ease'
    }}>
      <h2 style={{ 
        margin: '0 0 15px 0', 
        fontSize: '1.2rem', 
        fontWeight: 800, 
        letterSpacing: '2px', 
        textTransform: 'uppercase', 
        color: nightMode ? '#00ffcc' : '#ff5e3a', 
        textShadow: nightMode ? '0 0 10px rgba(0,255,204,0.5)' : 'none' 
      }}>City Telemetry</h2>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
        <span style={{ opacity: 0.8 }}>Status</span>
        <span style={{ color: nightMode ? '#00ffcc' : '#4ade80', fontWeight: 'bold' }}>Connected</span>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
        <span style={{ opacity: 0.8 }}>Node ID</span>
        <span style={{ fontFamily: 'monospace', fontWeight: 600 }}>{serverId || '...'}</span>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '20px' }}>
        <span style={{ opacity: 0.8 }}>Latency</span>
        <span style={{ fontFamily: 'monospace', fontWeight: 600 }}>{latencyMs}ms</span>
      </div>
      
      <div style={{ borderTop: nightMode ? '1px solid rgba(0,255,204,0.2)' : '1px solid rgba(0,0,0,0.1)', paddingTop: '15px' }}>
        <div style={{ fontSize: '0.85rem', opacity: 0.7, marginBottom: '10px', textTransform: 'uppercase', fontWeight: 700 }}>Active Flags</div>
        {Object.entries(flags).length === 0 ? (
          <div style={{ opacity: 0.5, fontSize: '0.9rem' }}>No active flags</div>
        ) : (
          Object.entries(flags).map(([key, val]) => (
            <div key={key} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '5px', fontSize: '0.95rem' }}>
              <span style={{ fontWeight: 500 }}>{key}</span>
              <span style={{ 
                color: val ? (nightMode ? '#00ffcc' : '#4ade80') : '#f87171',
                fontWeight: 'bold',
                textShadow: val && nightMode ? '0 0 5px rgba(0,255,204,0.5)' : 'none'
              }}>{val.toString()}</span>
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
    
    // Slightly rotate the rain volume for dynamic effect
    mesh.current.rotation.y += delta * 0.1;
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
      <pointsMaterial 
        size={0.08} 
        color="#00ffff" 
        transparent 
        opacity={0.6} 
        sizeAttenuation={true} 
        blending={THREE.AdditiveBlending} 
      />
    </points>
  );
}

export function StaticCity() {
  const b1 = useGLTF('/models/building-a.glb');
  const b2 = useGLTF('/models/building-b.glb');
  const b3 = useGLTF('/models/building-c.glb');
  const b4 = useGLTF('/models/building-d.glb');
  
  const texture = useTexture('/models/variation-a.png');
  
  useMemo(() => {
    texture.flipY = false;
    texture.colorSpace = THREE.SRGBColorSpace;
  }, [texture]);

  useEffect(() => {
    const enableShadowsAndTextures = (scene) => {
      scene.traverse((child) => {
        if (child.isMesh) {
          child.castShadow = true;
          child.receiveShadow = true;
          if (child.material) {
            child.material.map = texture;
            child.material.color.setHex(0xffffff);
            child.material.needsUpdate = true;
          }
        }
      });
    };
    
    enableShadowsAndTextures(b1.scene);
    enableShadowsAndTextures(b2.scene);
    enableShadowsAndTextures(b3.scene);
    enableShadowsAndTextures(b4.scene);
  }, [b1, b2, b3, b4, texture]);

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
  const nightMode = useStore(state => state.flags.night_mode);
  const { scene } = useGLTF('/models/building-skyscraper-a.glb');
  const texture = useTexture('/models/variation-a.png');
  const groupRef = useRef();
  
  useMemo(() => {
    texture.flipY = false;
    texture.colorSpace = THREE.SRGBColorSpace;
  }, [texture]);
  
  useEffect(() => {
    scene.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
        if (child.material) {
          child.material.map = texture;
          child.material.color.setHex(0xffffff);
          child.material.needsUpdate = true;
        }
      }
    });
  }, [scene, texture]);

  useFrame((state, delta) => {
    // Intentionally left empty to keep the central building steady
  });

  if (!showTower) return null;

  return (
    <group ref={groupRef} position={[0, 0, 0]} scale={1.2}>
      <primitive object={scene} />
      {/* Central tower internal light */}
      <pointLight position={[0, 5, 0]} intensity={nightMode ? 5 : 2} color={nightMode ? "#00ffcc" : "#ff3366"} distance={10} />
    </group>
  );
}

function SceneController() {
  const nightMode = useStore(state => state.flags.night_mode);
  const { scene } = useThree();
  
  useEffect(() => {
    scene.fog = new THREE.FogExp2(nightMode ? '#0f0c29' : '#ff7e5f', 0.03);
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
    <div style={{ 
      width: '100vw', 
      height: '100vh', 
      background: nightMode ? 'linear-gradient(to bottom, #0f0c29, #302b63, #24243e)' : 'linear-gradient(to bottom, #ff7e5f, #feb47b)', 
      transition: 'background 2s ease' 
    }}>
      <HUD />
      <Canvas camera={{ position: [20, 15, 20], fov: 50 }} shadows>
        <SceneController />
        
        <ambientLight intensity={nightMode ? 0.2 : 0.8} />
        <directionalLight 
          position={[10, 20, 10]} 
          intensity={nightMode ? 0.5 : 1.5} 
          castShadow
          shadow-mapSize-width={2048}
          shadow-mapSize-height={2048}
        />
        
        {/* Accent lights for night mode */}
        {nightMode && <pointLight position={[-15, 5, -15]} intensity={3} color="#ff0055" distance={40} />}
        {nightMode && <pointLight position={[15, 5, 15]} intensity={3} color="#7a00ff" distance={40} />}
        {nightMode && <pointLight position={[-15, 5, 15]} intensity={3} color="#00d4ff" distance={40} />}
        {nightMode && <pointLight position={[15, 5, -15]} intensity={3} color="#ffaa00" distance={40} />}

        <Suspense fallback={null}>
          <Environment preset={nightMode ? "night" : "sunset"} />
          {nightMode && <Stars radius={100} depth={50} count={5000} factor={4} saturation={0} fade speed={1} />}
          
          <StaticCity />
          <CentralTower />
          <Rain />
          
          <ContactShadows resolution={1024} scale={50} blur={2} opacity={0.6} far={10} color="#000000" />
          
          {/* Ground Plane */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} receiveShadow>
            <planeGeometry args={[150, 150]} />
            <meshStandardMaterial 
              color={nightMode ? '#0a0a1a' : '#ffe4d6'} 
              roughness={0.1} 
              metalness={0.8} 
            />
          </mesh>
        </Suspense>
        
        <OrbitControls 
          makeDefault
          enableDamping
          dampingFactor={0.05}
          minDistance={5}
          maxDistance={70}
          maxPolarAngle={Math.PI / 2 - 0.05} // Prevent camera from going below ground
        />
      </Canvas>
    </div>
  );
}
