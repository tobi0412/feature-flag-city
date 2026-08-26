import { useStore } from './store';

export class WebSocketClient {
  constructor() {
    this.ws = null;
    this.url = 'ws://localhost:80/ws';
    this.pingInterval = null;
    this.reconnectTimeout = null;
  }

  connect() {
    this.ws = new WebSocket(this.url);

    this.ws.onopen = () => {
      console.log('Connected to backend WebSocket');
      this.startPingInterval();
    };

    this.ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        const store = useStore.getState();

        switch (data.type) {
          case 'init':
            store.setInitialState(data.state);
            break;
          case 'update':
            store.updateFlag(data.flag, data.value);
            break;
          case 'pong':
            store.registerPong(data.timestamp, data.server_id);
            break;
          default:
            console.warn('Unknown message type:', data.type);
        }
      } catch (err) {
        console.error('Failed to parse websocket message', err);
      }
    };

    this.ws.onclose = () => {
      console.log('WebSocket connection closed. Reconnecting in 2s...');
      this.cleanup();
      this.reconnectTimeout = setTimeout(() => this.connect(), 2000);
    };

    this.ws.onerror = (err) => {
      console.error('WebSocket error:', err);
      this.ws.close();
    };
  }

  startPingInterval() {
    this.pingInterval = setInterval(() => {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify({
          type: 'ping',
          timestamp: Date.now()
        }));
      }
    }, 5000);
  }

  cleanup() {
    if (this.pingInterval) {
      clearInterval(this.pingInterval);
    }
  }

  disconnect() {
    this.cleanup();
    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout);
    }
    if (this.ws) {
      this.ws.onclose = null; // Prevent reconnect logic during manual disconnect
      this.ws.close();
    }
  }
}

// Singleton instance helper
export const initWebSocket = () => {
  // If running in browser, construct WS url relative to current host
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const url = `${protocol}//${window.location.host}/ws`;
  
  const client = new WebSocketClient(url);
  client.connect();
  return client;
};
