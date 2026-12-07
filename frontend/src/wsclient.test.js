import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { WebSocketClient } from './wsclient';
import { useStore } from './store';

describe('WebSocketClient Adapter', () => {
  let wsClient;
  let mockSocket;

  beforeEach(() => {
    vi.useFakeTimers();
    useStore.setState({ flags: {}, latencyMs: 0, serverId: null });

    // Mock the global WebSocket object
    mockSocket = {
      readyState: 1,
      send: vi.fn(),
      close: vi.fn(),
    };
    global.WebSocket = vi.fn(function() {
      return mockSocket;
    });

    global.WebSocket.OPEN = 1;

    wsClient = new WebSocketClient('ws://localhost/ws');
    wsClient.connect();
  });

  afterEach(() => {
    vi.useRealTimers();
    wsClient.disconnect();
    vi.restoreAllMocks();
  });

  it('connects to the provided URL', () => {
    expect(global.WebSocket).toHaveBeenCalledWith('ws://localhost/ws');
  });

  it('sets initial state on "init" message', () => {
    const payload = JSON.stringify({ type: 'init', state: { night_mode: true } });
    
    // Simulate server sending message
    mockSocket.onmessage({ data: payload });

    expect(useStore.getState().flags).toEqual({ night_mode: true });
    expect(useStore.getState().connectionStatus).toBe('connected');
  });

  it('updates a flag on "update" message', () => {
    useStore.setState({ flags: { a: 1 } });
    
    const payload = JSON.stringify({ type: 'update', flag: 'a', value: 2 });
    mockSocket.onmessage({ data: payload });

    expect(useStore.getState().flags).toEqual({ a: 2 });
  });

  it('registers pong on "pong" message', () => {
    vi.setSystemTime(1050); // mock current Date.now()
    
    const payload = JSON.stringify({ type: 'pong', timestamp: 1000, server_id: 'node-A' });
    mockSocket.onmessage({ data: payload });

    expect(useStore.getState().latencyMs).toBe(50);
    expect(useStore.getState().serverId).toBe('node-A');
  });

  it('sends ping payload periodically', () => {
    vi.setSystemTime(2000);
    mockSocket.onopen(); // Triggers the ping loop

    vi.advanceTimersByTime(5000); // Wait 1 interval

    expect(mockSocket.send).toHaveBeenCalledTimes(2);
    
    const sentArgs = JSON.parse(mockSocket.send.mock.lastCall[0]);
    expect(sentArgs.type).toBe('ping');
    expect(sentArgs.timestamp).toBe(7000); // 2000 + 5000
  });
});
