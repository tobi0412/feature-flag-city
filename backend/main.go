package main

import (
	"context"
	"database/sql"
	"encoding/json"
	"log"
	"net/http"
	"os"
	"time"

	"backend/internal/adapters/postgres"
	"backend/internal/adapters/redis"
	"backend/internal/adapters/websocket"
	"backend/internal/core"

	_ "github.com/lib/pq"
	goredis "github.com/redis/go-redis/v9"
)

func main() {
	// 1. Load configuration from environment
	pgDSN := os.Getenv("DATABASE_URL")
	if pgDSN == "" {
		pgDSN = "postgres://postgres:postgres@localhost:5432/feature_flag_city?sslmode=disable"
	}

	redisAddr := os.Getenv("REDIS_URL")
	if redisAddr == "" {
		redisAddr = "localhost:6379"
	}

	serverID := os.Getenv("HOSTNAME")
	if serverID == "" {
		serverID = "local-node"
	}

	// 2. Initialize PostgreSQL Adapter
	db, err := sql.Open("postgres", pgDSN)
	if err != nil {
		log.Fatalf("Failed to connect to Postgres: %v", err)
	}
	defer db.Close()

	if err := db.Ping(); err != nil {
		log.Printf("Warning: Postgres is unreachable: %v. Initial state will be empty.", err)
	}
	
	// Create table if not exists (for local testing convenience)
	_, _ = db.Exec(`CREATE TABLE IF NOT EXISTS feature_flags (id VARCHAR(255) PRIMARY KEY, value JSONB NOT NULL)`)
	
	store := postgres.NewPostgresStore(db)

	// 3. Initialize WebSocket Hub (Outbound Event Publisher)
	// We need to pass the UseCase to the Hub, but the UseCase needs the Hub as a publisher.
	// To break the cycle, we create the Hub with a nil UseCase, then set it.
	hub := websocket.NewHub(nil, serverID)

	// 4. Initialize Core Domain (UseCase)
	usecase := core.NewFeatureFlagUseCase(store, hub)
	hub.SetUseCase(usecase)
	
	// 5. Initialize Redis Subscriber (Inbound Adapter)
	rdb := goredis.NewClient(&goredis.Options{
		Addr: redisAddr,
	})
	subscriber := redis.NewRedisSubscriber(rdb, usecase)

	// 6. Start Background Processes
	ctx := context.Background()
	
	go hub.Run(ctx)
	go subscriber.Start(ctx, "feature_flags")

	// 7. Start HTTP Server
	http.HandleFunc("/ws", hub.ServeWs)
	
	http.HandleFunc("/api/toggle", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Access-Control-Allow-Origin", "*")
		w.Header().Set("Access-Control-Allow-Methods", "POST, OPTIONS")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type")
		if r.Method == "OPTIONS" {
			return
		}
		
		var req struct {
			Flag  string      `json:"flag"`
			Value interface{} `json:"value"`
		}
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			http.Error(w, err.Error(), http.StatusBadRequest)
			return
		}

		valBytes, _ := json.Marshal(req.Value)
		_, err := db.Exec("INSERT INTO feature_flags (id, value) VALUES ($1, $2) ON CONFLICT (id) DO UPDATE SET value = EXCLUDED.value", req.Flag, valBytes)
		if err != nil {
			http.Error(w, err.Error(), http.StatusInternalServerError)
			return
		}

		msgBytes, _ := json.Marshal(req)
		rdb.Publish(ctx, "feature_flags", string(msgBytes))

		w.WriteHeader(http.StatusOK)
	})
	
	// Basic healthcheck
	http.HandleFunc("/health", func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusOK)
		w.Write([]byte("OK"))
	})

	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}
	
	log.Printf("Starting Feature Flag City backend on node [%s] listening on :%s", serverID, port)
	
	srv := &http.Server{
		Addr:         ":" + port,
		ReadTimeout:  10 * time.Second,
		WriteTimeout: 10 * time.Second,
	}

	if err := srv.ListenAndServe(); err != nil {
		log.Fatalf("Server failed: %v", err)
	}
}
