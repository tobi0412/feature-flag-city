package redis

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"time"

	"backend/internal/core"

	"github.com/redis/go-redis/v9"
)

type RedisSubscriber struct {
	client  *redis.Client
	usecase core.FeatureFlagUseCase
}

func NewRedisSubscriber(client *redis.Client, usecase core.FeatureFlagUseCase) *RedisSubscriber {
	return &RedisSubscriber{
		client:  client,
		usecase: usecase,
	}
}

func (s *RedisSubscriber) Start(ctx context.Context, channel string) error {
	pubsub := s.client.Subscribe(ctx, channel)
	if _, err := pubsub.ReceiveTimeout(ctx, 5*time.Second); err != nil {
		pubsub.Close()
		return fmt.Errorf("failed to subscribe to %s: %w", channel, err)
	}
	go s.consume(ctx, pubsub)
	return nil
}

func (s *RedisSubscriber) consume(ctx context.Context, pubsub *redis.PubSub) {
	defer pubsub.Close()

	ch := pubsub.Channel()

	for {
		select {
		case <-ctx.Done():
			return
		case msg, ok := <-ch:
			if !ok {
				return
			}
			if err := s.handleMessage(msg.Payload); err != nil {
				log.Printf("Failed to handle redis message: %v", err)
			}
		}
	}
}

type flagPayload struct {
	Flag  string      `json:"flag"`
	Value interface{} `json:"value"`
}

func (s *RedisSubscriber) handleMessage(payload string) error {
	var data flagPayload
	if err := json.Unmarshal([]byte(payload), &data); err != nil {
		return fmt.Errorf("invalid json: %w", err)
	}

	if data.Flag == "" {
		return errors.New("missing flag name in payload")
	}

	return s.usecase.HandleFlagUpdate(data.Flag, data.Value)
}
