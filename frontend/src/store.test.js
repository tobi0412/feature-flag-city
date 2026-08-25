import { describe, it, expect, beforeEach, vi } from 'vitest';
import { useStore } from './store';

describe('Telemetry Domain (Zustand Store)', () => {
  beforeEach(() => {
    // Reset store state before each test
    useStore.setState({ flags: {}, latencyMs: 0, serverId: null });
  });

  it('setInitialState should overwrite the flags map', () => {
    const initialState = { night_mode: true, enable_rain: false };
    useStore.getState().setInitialState(initialState);
    
    expect(useStore.getState().flags).toEqual(initialState);
  });

  it('updateFlag should patch a single flag without dropping others', () => {
    useStore.setState({ flags: { night_mode: true, show_tower: false } });
    
    useStore.getState().updateFlag('show_tower', true);
    
    expect(useStore.getState().flags).toEqual({
      night_mode: true,
      show_tower: true
    });
  });

  it('registerPong should calculate latency based on timestamp', () => {
    // Mock Date.now to be deterministic
    const mockNow = 1050;
    vi.spyOn(Date, 'now').mockReturnValue(mockNow);

    useStore.getState().registerPong(1000, 'node-1');

    const state = useStore.getState();
    expect(state.latencyMs).toBe(50); // 1050 - 1000
    expect(state.serverId).toBe('node-1');

    vi.restoreAllMocks();
  });
});
