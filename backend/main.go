package main

import (
	"context"
	"database/sql"
	"encoding/json"
	"log"
	"net/http"
	"os"
	"strings"
	"time"

	"backend/internal/adapters/postgres"
	"backend/internal/adapters/redis"
	"backend/internal/adapters/websocket"
	"backend/internal/core"

	_ "github.com/lib/pq"
	goredis "github.com/redis/go-redis/v9"
)

func main() {
	ctx := context.Background()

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

	store := postgres.NewPostgresStore(db)
	startupCtx, cancelStartup := context.WithTimeout(ctx, 10*time.Second)
	err = store.Initialize(startupCtx)
	cancelStartup()
	if err != nil {
		log.Fatalf("Failed to initialize Postgres: %v", err)
	}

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
	defer rdb.Close()
	subscriber := redis.NewRedisSubscriber(rdb, usecase)

	// 6. Start Background Processes
	go hub.Run(ctx)
	const flagChannel = "feature_flags"
	if err := subscriber.Start(ctx, flagChannel); err != nil {
		log.Fatal(err)
	}

	// 7. Start HTTP Server
	http.HandleFunc("/ws", hub.ServeWs)

	http.HandleFunc("/api/toggle", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Access-Control-Allow-Origin", "*")
		w.Header().Set("Access-Control-Allow-Methods", "POST, OPTIONS")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type")
		if r.Method == http.MethodOptions {
			return
		}
		if r.Method != http.MethodPost {
			w.Header().Set("Allow", "POST, OPTIONS")
			http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
			return
		}

		var req struct {
			Flag  string          `json:"flag"`
			Value json.RawMessage `json:"value"`
		}
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			http.Error(w, err.Error(), http.StatusBadRequest)
			return
		}
		if strings.TrimSpace(req.Flag) == "" || len(req.Value) == 0 {
			http.Error(w, "flag and value are required", http.StatusBadRequest)
			return
		}

		msgBytes, _ := json.Marshal(req)
		saved, err := store.SaveAndNotify(r.Context(), req.Flag, req.Value, func() error {
			return rdb.Publish(ctx, flagChannel, msgBytes).Err()
		})
		if err != nil {
			if saved {
				log.Printf("Failed to publish update for %q: %v", req.Flag, err)
				http.Error(w, "flag saved but update could not be broadcast", http.StatusServiceUnavailable)
			} else {
				http.Error(w, err.Error(), http.StatusInternalServerError)
			}
			return
		}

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
