import React, { useState } from 'react';
import { Activity, Building2, Car, CloudRain, Flag, Moon, SlidersHorizontal } from 'lucide-react';
import { useStore } from '../store';

const cityFlags = {
  night_mode: { label: 'Night mode', description: 'Light up the city after dark', Icon: Moon },
  enable_rain: { label: 'Rain', description: 'Bring a shower over the city', Icon: CloudRain },
  show_central_tower: { label: 'Central tower', description: 'Raise a landmark downtown', Icon: Building2 },
  cars: { label: 'Cars', description: 'Send traffic through the streets', Icon: Car },
};

const connectionLabels = {
  connecting: 'Connecting',
  connected: 'Connected',
  reconnecting: 'Reconnecting',
};

export function ConnectionBadge() {
  const status = useStore(state => state.connectionStatus);

  return (
    <span className="connection-badge" data-status={status} role="status">
      <span className="connection-dot" aria-hidden="true" />
      {connectionLabels[status]}
    </span>
  );
}

function FlagSwitch({ name, enabled, connected }) {
  const [pending, setPending] = useState(false);
  const [updateFailed, setUpdateFailed] = useState(false);
  const { label, description, Icon } = Object.hasOwn(cityFlags, name)
    ? cityFlags[name]
    : { label: name, Icon: Flag };

  async function toggle() {
    setPending(true);
    setUpdateFailed(false);

    try {
      const response = await fetch('/api/toggle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ flag: name, value: !enabled }),
        signal: AbortSignal.timeout(10000),
      });

      if (!response.ok) setUpdateFailed(true);
    } catch {
      setUpdateFailed(true);
    } finally {
      setPending(false);
    }
  }

  return (
    <li className="flag-item">
      <div className="flag-row">
        <Icon className="flag-icon" aria-hidden="true" size={18} />
        <div className="flag-copy">
          <span className="flag-label">{label}</span>
          {description && <span className="flag-description">{description}</span>}
        </div>
        <button
          type="button"
          className="flag-switch"
          role="switch"
          aria-label={label}
          aria-checked={enabled}
          aria-busy={pending}
          disabled={!connected || pending}
          onClick={toggle}
        >
          <span aria-hidden="true">{enabled ? 'On' : 'Off'}</span>
          <span className="switch-track" aria-hidden="true" />
        </button>
      </div>
      {updateFailed && <p className="flag-error" role="alert">Couldn’t update {label.toLowerCase()}. Try again.</p>}
    </li>
  );
}

export function FlagControls() {
  const flags = useStore(state => state.flags);
  const connected = useStore(state => state.connectionStatus === 'connected');
  const flagNames = [...new Set([...Object.keys(cityFlags), ...Object.keys(flags)])];
  const enabledCount = flagNames.filter(name => Boolean(flags[name])).length;

  return (
    <section className="dock-section" aria-labelledby="flag-title">
      <div className="dock-heading">
        <SlidersHorizontal aria-hidden="true" size={19} />
        <h2 id="flag-title">Feature flags</h2>
      </div>
      <p className="flag-summary" aria-live="polite">
        {connected ? `${enabledCount} of ${flagNames.length} enabled` : 'Waiting for a connection'}
      </p>
      <ul className="flag-list">
        {flagNames.map(name => (
          <FlagSwitch key={name} name={name} enabled={Boolean(flags[name])} connected={connected} />
        ))}
      </ul>
    </section>
  );
}

export default function HUD() {
  const latencyMs = useStore(state => state.latencyMs);
  const serverId = useStore(state => state.serverId);
  const connected = useStore(state => state.connectionStatus === 'connected');

  return (
    <section className="dock-section telemetry" aria-labelledby="telemetry-title">
      <div className="dock-heading">
        <Activity aria-hidden="true" size={19} />
        <h2 id="telemetry-title">City telemetry</h2>
      </div>
      <dl className="telemetry-list">
        <div>
          <dt>Server node</dt>
          <dd>{(connected && serverId) || '—'}</dd>
        </div>
        <div>
          <dt>Round-trip latency</dt>
          <dd>{connected && serverId ? `${latencyMs} ms` : '—'}</dd>
        </div>
      </dl>
    </section>
  );
}
