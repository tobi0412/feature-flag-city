import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, it, expect, beforeEach } from 'vitest';
import HUD, { ConnectionBadge, FlagControls } from './components/HUD';
import { useStore } from './store';

describe('City controls and telemetry', () => {
  beforeEach(() => {
    useStore.setState({ flags: {}, latencyMs: 0, serverId: null, connectionStatus: 'connecting' });
  });

  it('shows live server telemetry after connecting', () => {
    useStore.setState({ latencyMs: 42, serverId: 'node-A', connectionStatus: 'connected' });

    render(<><ConnectionBadge /><HUD /></>);

    expect(screen.getByRole('status')).toHaveTextContent('Connected');
    expect(screen.getByText('42 ms')).toBeInTheDocument();
    expect(screen.getByText('node-A')).toBeInTheDocument();
  });

  it('disables flag changes while reconnecting', () => {
    useStore.setState({ flags: { night_mode: true }, connectionStatus: 'reconnecting' });

    render(<><ConnectionBadge /><FlagControls /></>);

    expect(screen.getByText('Reconnecting')).toBeInTheDocument();
    expect(screen.getByRole('switch', { name: 'Night mode' })).toBeChecked();
    expect(screen.getByRole('switch', { name: 'Night mode' })).toBeDisabled();
  });
});
