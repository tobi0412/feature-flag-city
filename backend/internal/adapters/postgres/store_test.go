package postgres

import (
	"database/sql"
	"reflect"
	"testing"

	"github.com/DATA-DOG/go-sqlmock"
	_ "github.com/lib/pq"
)

func TestPostgresStore_LoadAllFlags(t *testing.T) {
	db, mock, err := sqlmock.New()
	if err != nil {
		t.Fatalf("an error '%s' was not expected when opening a stub database connection", err)
	}
	defer db.Close()

	store := NewPostgresStore(db)

	rows := sqlmock.NewRows([]string{"id", "value"}).
		AddRow("night_mode", `true`).
		AddRow("enable_rain", `false`).
		AddRow("show_central_tower", `{"x": 10}`)

	mock.ExpectQuery("^SELECT id, value FROM feature_flags$").WillReturnRows(rows)

	flags, err := store.LoadAllFlags()
	if err != nil {
		t.Fatalf("expected no error, got %v", err)
	}

	expected := map[string]interface{}{
		"night_mode":         true,
		"enable_rain":        false,
		"show_central_tower": map[string]interface{}{"x": float64(10)}, // JSON parser returns numbers as float64
	}

	if !reflect.DeepEqual(flags, expected) {
		t.Errorf("expected flags %v, got %v", expected, flags)
	}

	if err := mock.ExpectationsWereMet(); err != nil {
		t.Errorf("there were unfulfilled expectations: %s", err)
	}
}

func TestPostgresStore_LoadAllFlags_Error(t *testing.T) {
	db, mock, err := sqlmock.New()
	if err != nil {
		t.Fatalf("an error '%s' was not expected when opening a stub database connection", err)
	}
	defer db.Close()

	store := NewPostgresStore(db)

	mock.ExpectQuery("^SELECT id, value FROM feature_flags$").WillReturnError(sql.ErrConnDone)

	flags, err := store.LoadAllFlags()
	if err == nil {
		t.Fatal("expected error, got nil")
	}
	if flags != nil {
		t.Errorf("expected nil flags, got %v", flags)
	}

	if err := mock.ExpectationsWereMet(); err != nil {
		t.Errorf("there were unfulfilled expectations: %s", err)
	}
}
