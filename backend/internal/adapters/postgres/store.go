package postgres

import (
	"database/sql"
	"encoding/json"
	"fmt"
)

type PostgresStore struct {
	db *sql.DB
}

func NewPostgresStore(db *sql.DB) *PostgresStore {
	return &PostgresStore{db: db}
}

func (s *PostgresStore) LoadAllFlags() (map[string]interface{}, error) {
	rows, err := s.db.Query("SELECT id, value FROM feature_flags")
	if err != nil {
		return nil, fmt.Errorf("failed to query feature_flags: %w", err)
	}
	defer rows.Close()

	flags := make(map[string]interface{})
	for rows.Next() {
		var id string
		var valueJSON []byte
		if err := rows.Scan(&id, &valueJSON); err != nil {
			return nil, fmt.Errorf("failed to scan row: %w", err)
		}

		var value interface{}
		if err := json.Unmarshal(valueJSON, &value); err != nil {
			return nil, fmt.Errorf("failed to unmarshal JSON value for flag %s: %w", id, err)
		}
		flags[id] = value
	}

	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("row iteration error: %w", err)
	}

	return flags, nil
}
