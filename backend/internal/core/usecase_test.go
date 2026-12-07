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

	store.flags = map[string]interface{}{"night_mode": false}
	state, err = uc.GetInitialState()
	if err != nil || !reflect.DeepEqual(state, store.flags) {
		t.Fatalf("expected current stored state %v, got %v (error %v)", store.flags, state, err)
	}
}

func TestFeatureFlagUseCase_HandleFlagUpdate(t *testing.T) {
	initialFlags := map[string]interface{}{"night_mode": true}
	store := &mockStore{flags: initialFlags}
	pub := &mockPublisher{}

	uc := NewFeatureFlagUseCase(store, pub)

	err := uc.HandleFlagUpdate("night_mode", false)
	if err != nil {
		t.Fatalf("expected no error, got %v", err)
	}

	// Verify the publisher was called
	if pub.callCount != 1 {
		t.Errorf("expected broadcast to be called once, got %d", pub.callCount)
	}
	if pub.broadcastedFlag != "night_mode" || pub.broadcastedValue != false {
		t.Errorf("expected broadcast of night_mode: false, got %s: %v", pub.broadcastedFlag, pub.broadcastedValue)
	}
}
