package postgres

import (
	"context"
	"database/sql"
	"database/sql/driver"
	"encoding/json"
	"fmt"
	"time"
)

type PostgresStore struct {
	db *sql.DB
}

func NewPostgresStore(db *sql.DB) *PostgresStore {
	return &PostgresStore{db: db}
}

func (s *PostgresStore) Initialize(ctx context.Context) error {
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()

	if _, err := tx.ExecContext(ctx, "SELECT pg_advisory_xact_lock(hashtext('feature_flag_city.schema'))"); err != nil {
		return err
	}
	if _, err := tx.ExecContext(ctx, `
		CREATE TABLE IF NOT EXISTS feature_flags (
			id VARCHAR(255) PRIMARY KEY,
			value JSONB NOT NULL
		);
		INSERT INTO feature_flags (id, value) VALUES
			('night_mode', 'false'),
			('enable_rain', 'false'),
			('show_central_tower', 'false'),
			('cars', 'false')
		ON CONFLICT (id) DO NOTHING;
	`); err != nil {
		return err
	}
	return tx.Commit()
}

func (s *PostgresStore) SaveAndNotify(ctx context.Context, flag string, value json.RawMessage, notify func() error) (saved bool, err error) {
	conn, err := s.db.Conn(ctx)
	if err != nil {
		return false, err
	}
	defer conn.Close()

	// Keep the lock through the publish so replicas observe writes in database order.
	if _, err := conn.ExecContext(ctx, "SELECT pg_advisory_lock(hashtext('feature_flag_city.flag'), hashtext($1))", flag); err != nil {
		conn.Raw(func(any) error { return driver.ErrBadConn })
		return false, err
	}
	defer func() {
		unlockCtx, cancel := context.WithTimeout(context.Background(), time.Second)
		defer cancel()
		if _, err := conn.ExecContext(unlockCtx, "SELECT pg_advisory_unlock(hashtext('feature_flag_city.flag'), hashtext($1))", flag); err != nil {
			conn.Raw(func(any) error { return driver.ErrBadConn })
		}
	}()

	_, err = conn.ExecContext(ctx, `
		INSERT INTO feature_flags (id, value) VALUES ($1, $2)
		ON CONFLICT (id) DO UPDATE SET value = EXCLUDED.value
	`, flag, []byte(value))
	if err != nil {
		return false, err
	}
	return true, notify()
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
