import React, { useEffect } from 'react';
import { Flag, Mouse, Move, Scan } from 'lucide-react';
import City from './components/City';
import HUD, { ConnectionBadge, FlagControls } from './components/HUD';
import { useStore } from './store';
import { initWebSocket } from './wsclient';
import './App.css';

export default function App() {
  const nightMode = useStore(state => Boolean(state.flags.night_mode));

  useEffect(() => {
    const client = initWebSocket();
    return () => client.disconnect();
  }, []);

  return (
    <div className="city-app" data-theme={nightMode ? 'night' : 'day'}>
      <header className="app-header">
        <span className="brand-mark"><Flag aria-hidden="true" size={19} /></span>
        <h1>Feature Flag City</h1>
        <ConnectionBadge />
      </header>

      <main className="workspace">
        <section className="city-stage" aria-labelledby="city-view-title">
          <City />
          <h2 className="stage-title" id="city-view-title">
            <Scan aria-hidden="true" size={16} />
            City view
          </h2>
          <div className="camera-hints">
            <span><Move aria-hidden="true" size={15} /> <span className="pointer-hint">Drag to orbit</span><span className="touch-hint">Swipe to orbit</span></span>
            <span><Mouse aria-hidden="true" size={15} /> <span className="pointer-hint">Scroll to zoom</span><span className="touch-hint">Pinch to zoom</span></span>
          </div>
        </section>

        <aside className="control-dock" aria-label="City controls and telemetry">
          <FlagControls />
          <HUD />
        </aside>
      </main>
    </div>
  );
}
