import React, { Suspense, useRef, useMemo, useEffect } from 'react';
import { Canvas, useFrame, useThree, extend } from '@react-three/fiber';
import { useGLTF, ContactShadows, Environment, OrbitControls, Stars, useTexture } from '@react-three/drei';
import * as THREE from 'three';
import { useStore } from './store';
import { initWebSocket } from './wsclient';
import { generateCityGrid } from './utils/cityGenerator';
import { Sky } from './components/Sky';

extend({ Sky });

let wsInitialized = false;

export function FlagControls() {
  const flags = useStore(state => state.flags);
  const nightMode = flags.night_mode;
  
  const toggleFlag = async (flagName, currentValue) => {
    try {
      // Determine base URL dynamically (e.g. localhost:80 or 8080 depending on Traefik or local dev)
      const port = window.location.port === '5173' ? '80' : window.location.port;
      const host = window.location.hostname;
      const protocol = window.location.protocol;
      const baseUrl = `${protocol}//${host}${port ? `:${port}` : ''}`;
      
      await fetch(`${baseUrl}/api/toggle`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ flag: flagName, value: !currentValue })
      });
    } catch (e) {
      console.error(e);
    }
  };

  const defaultFlags = ['night_mode', 'enable_rain', 'show_central_tower'];
  const allFlags = Array.from(new Set([...defaultFlags, ...Object.keys(flags)]));

  return (
    <div style={{
      position: 'absolute', top: 20, right: 20, zIndex: 10,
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
      }}>Controls</h2>
      
      {allFlags.map(flag => {
        const val = !!flags[flag];
        return (
          <div key={flag} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
            <span style={{ fontSize: '0.95rem', fontWeight: 500, opacity: 0.9 }}>{flag}</span>
            <button 
              onClick={() => toggleFlag(flag, val)}
              style={{
                background: val ? (nightMode ? 'rgba(0, 255, 204, 0.2)' : 'rgba(74, 222, 128, 0.2)') : 'transparent',
                color: val ? (nightMode ? '#00ffcc' : '#16a34a') : (nightMode ? '#888' : '#666'),
                border: `1px solid ${val ? (nightMode ? '#00ffcc' : '#4ade80') : (nightMode ? '#555' : '#ccc')}`,
                padding: '6px 14px',
                borderRadius: '20px',
                cursor: 'pointer',
                fontWeight: 'bold',
                fontSize: '0.8rem',
                transition: 'all 0.2s ease',
                boxShadow: val && nightMode ? '0 0 10px rgba(0,255,204,0.3)' : 'none'
              }}
            >
              {val ? 'ON' : 'OFF'}
            </button>
          </div>
        );
      })}
    </div>
  );
}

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
  const count = 25000;
  const mesh = useRef();
  
  const particles = useMemo(() => {
    const temp = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      temp[i * 3] = (Math.random() - 0.5) * 100;     // x
      temp[i * 3 + 1] = Math.random() * 40;          // y
      temp[i * 3 + 2] = (Math.random() - 0.5) * 100; // z
    }
    return temp;
  }, [count]);

  useFrame((state, delta) => {
    if (!enableRain || !mesh.current) return;
    const positions = mesh.current.geometry.attributes.position.array;
    for (let i = 0; i < count; i++) {
      positions[i * 3 + 1] -= delta * 30; // fall down speed
      if (positions[i * 3 + 1] < -5) {
        positions[i * 3 + 1] = 40; // reset to top
      }
    }
    mesh.current.geometry.attributes.position.needsUpdate = true;
    
    // Slightly rotate the rain volume for dynamic effect
    mesh.current.rotation.y += delta * 0.05;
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

function Tile({ item, textures }) {
  const { scene } = useGLTF(`/models/${item.asset.filename}`);
  const clone = useMemo(() => scene.clone(), [scene]);
  
  const scaleXZ = item.scaleXZ || 1.0;
  const scale = [scaleXZ, (item.scaleY || 1) * scaleXZ, scaleXZ];

  useEffect(() => {

    clone.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
        
        let tex = null;
        if (item.asset.pkg === 'kenney-roads') {
          tex = textures.roads;
        } else if (item.asset.pkg === 'kenney-industrial-city') {
          tex = textures.industrial;
        } else if (item.asset.pkg === 'kenney-city-kit') {
          tex = textures.city;
        } else if (item.asset.pkg === 'kenney-suburb-city') {
          tex = textures.suburb;
        }
        
        if (child.material) {
          // CLONE material to prevent R3F useGLTF cache from being permanently mutated across HMR!
          child.material = child.material.clone();
          
          if (tex) {
            child.material.map = tex;
            child.material.color.setHex(0xffffff);
          } else {
            // Nature kit: Clear any stuck texture maps from cache
            child.material.map = null;
          }
          child.material.needsUpdate = true;
        }
      }
    });
  }, [clone, item.asset.pkg, textures]);
  
  return (
    <group position={[item.worldX, 0, item.worldZ]} rotation={[0, item.rotationY, 0]}>
      <primitive object={clone} scale={scale} />
    </group>
  );
}

export function DynamicCity() {
  const texCity = useTexture('/models/variation-a.png');
  const texRoads = useTexture('/models/roads-variation-a.png');
  const texInd = useTexture('/models/industrial-variation-a.png');
  const texSuburb = useTexture('/models/suburb-variation-a.png');
  
  useMemo(() => {
    [texCity, texRoads, texInd, texSuburb].forEach(tex => {
      tex.flipY = false;
      tex.colorSpace = THREE.SRGBColorSpace;
    });
  }, [texCity, texRoads, texInd, texSuburb]);
  
  const textures = { city: texCity, roads: texRoads, industrial: texInd, suburb: texSuburb };
  
  const { grid } = useMemo(() => generateCityGrid(), []);
  
  return (
    <>
      {grid.map(item => {
        if (item.isCenter) return null; // handled by CentralTower
        if (!item.asset) return null;
        return <Tile key={item.id} item={item} textures={textures} />;
      })}
    </>
  );
}

export function CentralTower() {
  const showTower = useStore(state => state.flags.show_central_tower);
  const nightMode = useStore(state => state.flags.night_mode);
  
  const { scene: towerScene } = useGLTF('/models/building-skyscraper-a.glb');
  
  const texCity = useTexture('/models/variation-a.png');
  const groupRef = useRef();
  
  useMemo(() => {
    texCity.flipY = false;
    texCity.colorSpace = THREE.SRGBColorSpace;
  }, [texCity]);
  
  useEffect(() => {
    towerScene.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
        if (child.material) {
          child.material.map = texCity;
          child.material.color.setHex(0xffffff);
          child.material.needsUpdate = true;
        }
      }
    });
  }, [towerScene, texCity]);

  useFrame((state, delta) => {
    // Intentionally left empty to keep the central building steady
  });

  return (
    <group ref={groupRef} position={[0, 0, 0]} scale={showTower ? [2.0, 6.0, 2.0] : [0,0,0]}>
      {showTower && (
        <>
          <primitive object={towerScene} />
          <pointLight position={[0, 5, 0]} intensity={nightMode ? 5 : 2} color={nightMode ? "#00ffcc" : "#ff3366"} distance={10} />
        </>
      )}
    </group>
  );
}

function DioramaBase() {
  const nightMode = useStore(state => state.flags.night_mode);
  const { scene } = useGLTF('/models/floating_island.glb');
  
  const clone = useMemo(() => {
    const c = scene.clone();
    c.traverse((child) => {
      if (child.isMesh) {
        child.receiveShadow = true;
        child.castShadow = true;
        // If the model has materials, we can optionally tint them for nightMode
        // but for now we let the ambient/directional lights handle it.
      }
    });
    return c;
  }, [scene]);

  return (
    <group position={[0, -0.15, 0]}>
      {/* Scaled up to cover the 45x45 grid. We might need to adjust Y if the center is bumpy */}
      <primitive object={clone} scale={[6.2, 6, 6.2]} position={[0, -23.75, 0]} />
    </group>
  );
}

function AnimatedSky() {
  const nightMode = useStore(state => state.flags.night_mode);
  const skyRef = useRef();
  
  useFrame((state) => {
    if (skyRef.current) {
      skyRef.current.material.uniforms.time.value = state.clock.getElapsedTime();
      
      const phi = Math.PI * 0.45;
      const theta = Math.PI * -0.25;
      const sunPosition = new THREE.Vector3().setFromSphericalCoords(1, phi, theta);
      skyRef.current.material.uniforms.sunPosition.value.copy(sunPosition);
      skyRef.current.material.uniforms.cloudCoverage.value = 0.45;
    }
  });

  if (nightMode) return null;

  return <sky ref={skyRef} scale={10000} />;
}

function SceneController() {
  const nightMode = useStore(state => state.flags.night_mode);
  const { scene } = useThree();
  
  useEffect(() => {
    // Extremely light fog to keep the diorama edges crisp but soften the distant void
    scene.fog = new THREE.FogExp2(nightMode ? '#0f0c29' : '#ff5e3a', 0.005);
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
      background: nightMode 
        ? 'radial-gradient(circle at center, #24243e 0%, #151236 60%, #080614 100%)' 
        : 'radial-gradient(circle at center, #ffd3b6 0%, #ff8a76 50%, #d84523 100%)',
      transition: 'background 2s ease' 
    }}>
      <HUD />
      <FlagControls />
      <Canvas camera={{ position: [20, 15, 20], fov: 50 }} shadows>
        <SceneController />
        
        <ambientLight intensity={nightMode ? 0.2 : 0.6} />
        
        {/* Main Sun Light */}
        <directionalLight 
          position={[10, 20, 10]} 
          intensity={nightMode ? 0.5 : 1.5} 
          castShadow
          shadow-mapSize-width={2048}
          shadow-mapSize-height={2048}
        />
        
        {/* Infinite Sky Bounce Light (illuminates underside of the island) */}
        <directionalLight 
          position={[-10, -20, -10]} 
          intensity={nightMode ? 0.1 : 1.2} 
          color={nightMode ? "#0f0c29" : "#aaccff"}
        />
        
        {/* Accent lights for night mode */}
        {nightMode && <pointLight position={[-15, 5, -15]} intensity={3} color="#ff0055" distance={40} />}
        {nightMode && <pointLight position={[15, 5, 15]} intensity={3} color="#7a00ff" distance={40} />}
        {nightMode && <pointLight position={[-15, 5, 15]} intensity={3} color="#00d4ff" distance={40} />}
        {nightMode && <pointLight position={[15, 5, -15]} intensity={3} color="#ffaa00" distance={40} />}

        <Suspense fallback={null}>
          <Environment preset={nightMode ? "night" : "sunset"} />
          <AnimatedSky />
          {nightMode && <Stars radius={100} depth={50} count={5000} factor={4} saturation={0} fade speed={1} />}
          
          <DynamicCity />
          <CentralTower />
          <Rain />
          
          <ContactShadows position={[0, 0.02, 0]} resolution={1024} scale={50} blur={2} opacity={0.6} far={10} color="#000000" />
          
          {/* Floating Diorama Base */}
          <DioramaBase />
        </Suspense>
        
        <OrbitControls 
          makeDefault
          enableDamping
          dampingFactor={0.05}
          minDistance={5}
          maxDistance={70}
          maxPolarAngle={Math.PI / 2 - 0.05} 
          target={[0, 0, 0]}
        />
      </Canvas>
    </div>
  );
}
