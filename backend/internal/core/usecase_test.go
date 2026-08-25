package core

import (
	"reflect"
	"testing"
)

// Mock Store
type mockStore struct {
	flags map[string]interface{}
	err   error
}

func (m *mockStore) LoadAllFlags() (map[string]interface{}, error) {
	return m.flags, m.err
}

// Mock Publisher
type mockPublisher struct {
	broadcastedFlag  string
	broadcastedValue interface{}
	err              error
	callCount        int
}

func (m *mockPublisher) BroadcastUpdate(flagName string, newValue interface{}) error {
	m.broadcastedFlag = flagName
	m.broadcastedValue = newValue
	m.callCount++
	return m.err
}

func TestFeatureFlagUseCase_GetInitialState(t *testing.T) {
	expectedFlags := map[string]interface{}{"night_mode": true}
	store := &mockStore{flags: expectedFlags}
	pub := &mockPublisher{}

	uc := NewFeatureFlagUseCase(store, pub)

	state, err := uc.GetInitialState()
	if err != nil {
		t.Fatalf("expected no error, got %v", err)
	}

	if !reflect.DeepEqual(state, expectedFlags) {
		t.Errorf("expected state %v, got %v", expectedFlags, state)
	}
}

func TestFeatureFlagUseCase_HandleFlagUpdate(t *testing.T) {
	initialFlags := map[string]interface{}{"night_mode": true}
	store := &mockStore{flags: initialFlags}
	pub := &mockPublisher{}

	uc := NewFeatureFlagUseCase(store, pub)

	// Need to call GetInitialState first to load the cache (as per initialization scenario)
	_, _ = uc.GetInitialState()

	err := uc.HandleFlagUpdate("night_mode", false)
	if err != nil {
		t.Fatalf("expected no error, got %v", err)
	}

	// Verify the cache was updated by calling GetInitialState again
	state, _ := uc.GetInitialState()
	if val, ok := state["night_mode"]; !ok || val != false {
		t.Errorf("expected night_mode to be false, got %v", val)
	}

	// Verify the publisher was called
	if pub.callCount != 1 {
		t.Errorf("expected broadcast to be called once, got %d", pub.callCount)
	}
	if pub.broadcastedFlag != "night_mode" || pub.broadcastedValue != false {
		t.Errorf("expected broadcast of night_mode: false, got %s: %v", pub.broadcastedFlag, pub.broadcastedValue)
	}
}
