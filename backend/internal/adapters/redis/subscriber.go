package redis

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log"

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

func (s *RedisSubscriber) Start(ctx context.Context, channel string) {
	pubsub := s.client.Subscribe(ctx, channel)
	defer pubsub.Close()

	ch := pubsub.Channel()

	for {
		select {
		case <-ctx.Done():
			return
		case msg := <-ch:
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
