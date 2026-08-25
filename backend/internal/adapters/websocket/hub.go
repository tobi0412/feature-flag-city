package websocket

import (
	"context"
	"encoding/json"
	"log"
	"net/http"
	"sync"

	"backend/internal/core"

	"github.com/gorilla/websocket"
)

var upgrader = websocket.Upgrader{
	ReadBufferSize:  1024,
	WriteBufferSize: 1024,
	CheckOrigin: func(r *http.Request) bool {
		return true // Allow all origins for the MVP
	},
}

type Hub struct {
	usecase    core.FeatureFlagUseCase
	serverID   string
	clients    map[*Client]bool
	register   chan *Client
	unregister chan *Client
	broadcast  chan []byte
	mu         sync.Mutex
}

func NewHub(usecase core.FeatureFlagUseCase, serverID string) *Hub {
	return &Hub{
		usecase:    usecase,
		serverID:   serverID,
		clients:    make(map[*Client]bool),
		register:   make(chan *Client),
		unregister: make(chan *Client),
		broadcast:  make(chan []byte),
	}
}

func (h *Hub) SetUseCase(uc core.FeatureFlagUseCase) {
	h.usecase = uc
}

func (h *Hub) Run(ctx context.Context) {
	for {
		select {
		case <-ctx.Done():
			return
		case client := <-h.register:
			h.mu.Lock()
			h.clients[client] = true
			h.mu.Unlock()
		case client := <-h.unregister:
			h.mu.Lock()
			if _, ok := h.clients[client]; ok {
				delete(h.clients, client)
				close(client.send)
			}
			h.mu.Unlock()
		case message := <-h.broadcast:
			h.mu.Lock()
			for client := range h.clients {
				select {
				case client.send <- message:
				default:
					close(client.send)
					delete(h.clients, client)
				}
			}
			h.mu.Unlock()
		}
	}
}

func (h *Hub) ServeWs(w http.ResponseWriter, r *http.Request) {
	conn, err := upgrader.Upgrade(w, r, nil)
	if err != nil {
		log.Printf("Failed to upgrade to websocket: %v", err)
		return
	}

	client := &Client{
		hub:  h,
		conn: conn,
		send: make(chan []byte, 256),
	}

	h.register <- client

	// Start goroutines for reading and writing
	go client.writePump()
	go client.readPump()

	// Send initial state
	state, err := h.usecase.GetInitialState()
	if err != nil {
		log.Printf("Failed to get initial state: %v", err)
		return
	}

	client.sendInitMessage(state)
}

func (h *Hub) BroadcastUpdate(flagName string, newValue interface{}) error {
	// We construct a simple JSON string to avoid unmarshalling overhead per client
	// In production, robust JSON encoding is preferred.
	// We'll use encoding/json for safety.
	importJSON := struct {
		Type  string      `json:"type"`
		Flag  string      `json:"flag"`
		Value interface{} `json:"value"`
	}{
		Type:  "update",
		Flag:  flagName,
		Value: newValue,
	}

	importJSONBytes, err := json.Marshal(importJSON)
	if err != nil {
		return err
	}

	h.broadcast <- importJSONBytes
	return nil
}
