package websocket

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/gorilla/websocket"
)

type mockUseCase struct {
	flags map[string]interface{}
}

func (m *mockUseCase) GetInitialState() (map[string]interface{}, error) {
	return m.flags, nil
}

func (m *mockUseCase) HandleFlagUpdate(flagName string, newValue interface{}) error {
	return nil
}

func TestWebSocketHub_ClientConnects(t *testing.T) {
	mockUC := &mockUseCase{flags: map[string]interface{}{"night_mode": true}}
	hub := NewHub(mockUC, "test-node")
	go hub.Run(context.Background())

	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		hub.ServeWs(w, r)
	}))
	defer server.Close()

	wsURL := "ws" + strings.TrimPrefix(server.URL, "http")
	ws, _, err := websocket.DefaultDialer.Dial(wsURL, nil)
	if err != nil {
		t.Fatalf("failed to connect to websocket: %v", err)
	}
	defer ws.Close()

	// Wait for init message
	ws.SetReadDeadline(time.Now().Add(1 * time.Second))
	_, msg, err := ws.ReadMessage()
	if err != nil {
		t.Fatalf("expected init message, got error: %v", err)
	}

	var payload map[string]interface{}
	if err := json.Unmarshal(msg, &payload); err != nil {
		t.Fatalf("failed to parse message: %v", err)
	}

	if payload["type"] != "init" {
		t.Errorf("expected type 'init', got %v", payload["type"])
	}

	state, ok := payload["state"].(map[string]interface{})
	if !ok || state["night_mode"] != true {
		t.Errorf("expected night_mode=true in state, got %v", state)
	}
}

func TestWebSocketHub_BroadcastUpdate(t *testing.T) {
	mockUC := &mockUseCase{flags: map[string]interface{}{"night_mode": true}}
	hub := NewHub(mockUC, "test-node")
	go hub.Run(context.Background())

	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		hub.ServeWs(w, r)
	}))
	defer server.Close()

	wsURL := "ws" + strings.TrimPrefix(server.URL, "http")

	// Connect Client 1
	ws1, _, _ := websocket.DefaultDialer.Dial(wsURL, nil)
	defer ws1.Close()
	_, _, _ = ws1.ReadMessage() // consume init

	// Connect Client 2
	ws2, _, _ := websocket.DefaultDialer.Dial(wsURL, nil)
	defer ws2.Close()
	_, _, _ = ws2.ReadMessage() // consume init

	// Broadcast
	hub.BroadcastUpdate("enable_rain", true)

	// Verify Client 1 receives broadcast
	ws1.SetReadDeadline(time.Now().Add(1 * time.Second))
	_, msg1, err := ws1.ReadMessage()
	if err != nil {
		t.Fatalf("client 1 failed to read broadcast: %v", err)
	}
	if !strings.Contains(string(msg1), `"type":"update"`) {
		t.Errorf("client 1 expected update message, got %s", string(msg1))
	}

	// Verify Client 2 receives broadcast
	ws2.SetReadDeadline(time.Now().Add(1 * time.Second))
	_, msg2, err := ws2.ReadMessage()
	if err != nil {
		t.Fatalf("client 2 failed to read broadcast: %v", err)
	}
	if !strings.Contains(string(msg2), `"type":"update"`) {
		t.Errorf("client 2 expected update message, got %s", string(msg2))
	}
}

func TestWebSocketClient_WritesOneJSONMessagePerFrame(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		conn, err := upgrader.Upgrade(w, r, nil)
		if err != nil {
			return
		}
		client := &Client{conn: conn, send: make(chan []byte, 2)}
		client.send <- []byte(`{"type":"update","flag":"night_mode","value":true}`)
		client.send <- []byte(`{"type":"update","flag":"enable_rain","value":true}`)
		close(client.send)
		client.writePump()
	}))
	defer server.Close()

	wsURL := "ws" + strings.TrimPrefix(server.URL, "http")
	ws, _, err := websocket.DefaultDialer.Dial(wsURL, nil)
	if err != nil {
		t.Fatal(err)
	}
	defer ws.Close()
	ws.SetReadDeadline(time.Now().Add(time.Second))
	for _, want := range []string{"night_mode", "enable_rain"} {
		var update struct {
			Flag string `json:"flag"`
		}
		if err := ws.ReadJSON(&update); err != nil {
			t.Fatalf("expected an update for %s: %v", want, err)
		}
		if update.Flag != want {
			t.Fatalf("expected flag %s, got %s", want, update.Flag)
		}
	}
}

func TestWebSocketHub_PingPong(t *testing.T) {
	mockUC := &mockUseCase{}
	hub := NewHub(mockUC, "test-node")
	go hub.Run(context.Background())

	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		hub.ServeWs(w, r)
	}))
	defer server.Close()

	wsURL := "ws" + strings.TrimPrefix(server.URL, "http")
	ws, _, _ := websocket.DefaultDialer.Dial(wsURL, nil)
	defer ws.Close()
	_, _, _ = ws.ReadMessage() // consume init

	// Send Ping
	pingMsg := `{"type": "ping", "timestamp": 12345}`
	err := ws.WriteMessage(websocket.TextMessage, []byte(pingMsg))
	if err != nil {
		t.Fatalf("failed to send ping: %v", err)
	}

	// Wait for Pong
	ws.SetReadDeadline(time.Now().Add(1 * time.Second))
	_, msg, err := ws.ReadMessage()
	if err != nil {
		t.Fatalf("expected pong message, got error: %v", err)
	}

	var payload map[string]interface{}
	json.Unmarshal(msg, &payload)

	if payload["type"] != "pong" {
		t.Errorf("expected type 'pong', got %v", payload["type"])
	}
	if payload["server_id"] != "test-node" {
		t.Errorf("expected server_id 'test-node', got %v", payload["server_id"])
	}
	if payload["timestamp"] != float64(12345) { // JSON unmarshals numbers to float64
		t.Errorf("expected timestamp 12345, got %v", payload["timestamp"])
	}
}
