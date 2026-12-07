import { useStore } from './store';

export class WebSocketClient {
  constructor(url) {
    this.ws = null;
    this.url = url;
    this.pingInterval = null;
    this.reconnectTimeout = null;
  }

  connect() {
    if (!this.reconnectTimeout) {
      useStore.setState({ connectionStatus: 'connecting', serverId: null, latencyMs: 0 });
    }
    this.ws = new WebSocket(this.url);

    this.ws.onopen = () => {
      this.startPingInterval();
    };

    this.ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        const store = useStore.getState();

        switch (data.type) {
          case 'init':
            store.setInitialState(data.state);
            useStore.setState({ connectionStatus: 'connected' });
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
      useStore.setState({ connectionStatus: 'reconnecting', serverId: null, latencyMs: 0 });
      this.cleanup();
      this.reconnectTimeout = setTimeout(() => this.connect(), 2000);
    };

    this.ws.onerror = (err) => {
      console.error('WebSocket error:', err);
      this.ws.close();
    };
  }

  startPingInterval() {
    const ping = () => {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify({
          type: 'ping',
          timestamp: Date.now()
        }));
      }
    };
    ping();
    this.pingInterval = setInterval(ping, 5000);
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
      this.ws.onmessage = null;
      this.ws.onopen = null;
      this.ws.onerror = null;
      this.ws.onclose = null; // Prevent reconnect logic during manual disconnect
      this.ws.close();
    }
  }
}

export const initWebSocket = () => {
  // If running in browser, construct WS url relative to current host
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const url = `${protocol}//${window.location.host}/ws`;
  
  const client = new WebSocketClient(url);
  client.connect();
  return client;
};
