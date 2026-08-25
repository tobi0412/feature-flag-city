import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { HUD } from './App';
import { useStore } from './store';

describe('UI Adapter (React)', () => {
  beforeEach(() => {
    useStore.setState({ flags: {}, latencyMs: 0, serverId: null });
  });

  it('renders latencyMs in the HUD', () => {
    useStore.setState({ latencyMs: 42, serverId: 'node-A' });
    
    render(<HUD />);
    
    expect(screen.getByText(/42ms/i)).toBeInTheDocument();
    expect(screen.getByText(/node-A/i)).toBeInTheDocument();
  });
});
