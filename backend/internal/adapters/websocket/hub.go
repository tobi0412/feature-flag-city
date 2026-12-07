package websocket

import (
	"context"
	"encoding/json"
	"log"
	"net/http"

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
	done       chan struct{}
}

func NewHub(usecase core.FeatureFlagUseCase, serverID string) *Hub {
	return &Hub{
		usecase:    usecase,
		serverID:   serverID,
		clients:    make(map[*Client]bool),
		register:   make(chan *Client),
		unregister: make(chan *Client),
		broadcast:  make(chan []byte),
		done:       make(chan struct{}),
	}
}

func (h *Hub) SetUseCase(uc core.FeatureFlagUseCase) {
	h.usecase = uc
}

func (h *Hub) Run(ctx context.Context) {
	defer close(h.done)
	for {
		select {
		case <-ctx.Done():
			for client := range h.clients {
				client.conn.Close()
			}
			return
		case client := <-h.register:
			state, err := h.usecase.GetInitialState()
			if err == nil {
				err = client.sendInitMessage(state)
			}
			if err != nil {
				log.Printf("Failed to send initial state: %v", err)
				client.conn.Close()
				continue
			}
			h.clients[client] = true
			go client.writePump()
			go client.readPump()
		case client := <-h.unregister:
			delete(h.clients, client)
		case message := <-h.broadcast:
			for client := range h.clients {
				select {
				case client.send <- message:
				default:
					client.conn.Close()
					delete(h.clients, client)
				}
			}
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
		done: make(chan struct{}),
	}

	select {
	case h.register <- client:
	case <-h.done:
		conn.Close()
	}
}

func (h *Hub) BroadcastUpdate(flagName string, newValue interface{}) error {
	update := struct {
		Type  string      `json:"type"`
		Flag  string      `json:"flag"`
		Value interface{} `json:"value"`
	}{
		Type:  "update",
		Flag:  flagName,
		Value: newValue,
	}

	message, err := json.Marshal(update)
	if err != nil {
		return err
	}

	select {
	case h.broadcast <- message:
		return nil
	case <-h.done:
		return context.Canceled
	}
}
