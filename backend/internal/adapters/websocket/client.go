package websocket

import (
	"encoding/json"
	"log"
	"time"

	"github.com/gorilla/websocket"
)

type Client struct {
	hub  *Hub
	conn *websocket.Conn
	send chan []byte
}

func (c *Client) sendInitMessage(state map[string]interface{}) {
	msg := struct {
		Type  string                 `json:"type"`
		State map[string]interface{} `json:"state"`
	}{
		Type:  "init",
		State: state,
	}

	b, err := json.Marshal(msg)
	if err == nil {
		c.send <- b
	}
}

func (c *Client) readPump() {
	defer func() {
		c.hub.unregister <- c
		c.conn.Close()
	}()
	for {
		_, message, err := c.conn.ReadMessage()
		if err != nil {
			if websocket.IsUnexpectedCloseError(err, websocket.CloseGoingAway, websocket.CloseAbnormalClosure) {
				log.Printf("error: %v", err)
			}
			break
		}
		
		// Handle ping messages
		var payload struct {
			Type      string      `json:"type"`
			Timestamp interface{} `json:"timestamp"` // keeping it as interface{} for generic parsing
		}
		if err := json.Unmarshal(message, &payload); err == nil && payload.Type == "ping" {
			pongMsg := struct {
				Type      string      `json:"type"`
				Timestamp interface{} `json:"timestamp"`
				ServerID  string      `json:"server_id"`
			}{
				Type:      "pong",
				Timestamp: payload.Timestamp,
				ServerID:  c.hub.serverID,
			}
			b, _ := json.Marshal(pongMsg)
			c.send <- b
		}
	}
}

func (c *Client) writePump() {
	ticker := time.NewTicker(54 * time.Second)
	defer func() {
		ticker.Stop()
		c.conn.Close()
	}()
	for {
		select {
		case message, ok := <-c.send:
			c.conn.SetWriteDeadline(time.Now().Add(10 * time.Second))
			if !ok {
				c.conn.WriteMessage(websocket.CloseMessage, []byte{})
				return
			}

			w, err := c.conn.NextWriter(websocket.TextMessage)
			if err != nil {
				return
			}
			w.Write(message)

			// Add queued chat messages to the current websocket message.
			n := len(c.send)
			for i := 0; i < n; i++ {
				w.Write([]byte{'\n'})
				w.Write(<-c.send)
			}

			if err := w.Close(); err != nil {
				return
			}
		case <-ticker.C:
			c.conn.SetWriteDeadline(time.Now().Add(10 * time.Second))
			if err := c.conn.WriteMessage(websocket.PingMessage, nil); err != nil {
				return
			}
		}
	}
}
