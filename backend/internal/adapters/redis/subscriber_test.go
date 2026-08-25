package redis

import (
	"testing"
)

type mockUseCase struct {
	calledFlag  string
	calledValue interface{}
}

func (m *mockUseCase) GetInitialState() (map[string]interface{}, error) {
	return nil, nil
}

func (m *mockUseCase) HandleFlagUpdate(flagName string, newValue interface{}) error {
	m.calledFlag = flagName
	m.calledValue = newValue
	return nil
}

func TestRedisSubscriber_handleMessage(t *testing.T) {
	mockUC := &mockUseCase{}
	sub := NewRedisSubscriber(nil, mockUC)

	// Valid payload
	validPayload := `{"flag": "night_mode", "value": true}`
	err := sub.handleMessage(validPayload)
	if err != nil {
		t.Fatalf("expected no error, got %v", err)
	}

	if mockUC.calledFlag != "night_mode" || mockUC.calledValue != true {
		t.Errorf("expected night_mode=true, got %s=%v", mockUC.calledFlag, mockUC.calledValue)
	}

	// Invalid JSON payload
	invalidPayload := `{"flag": "night_mode", "value": `
	err = sub.handleMessage(invalidPayload)
	if err == nil {
		t.Fatal("expected error for invalid JSON, got nil")
	}

	// Missing fields
	missingPayload := `{"value": true}`
	err = sub.handleMessage(missingPayload)
	if err == nil {
		t.Fatal("expected error for missing flag name, got nil")
	}
}
