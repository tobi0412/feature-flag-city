package core

type FeatureFlagUseCase interface {
	GetInitialState() (map[string]interface{}, error)
	HandleFlagUpdate(flagName string, newValue interface{}) error
}

type FeatureFlagStorePort interface {
	LoadAllFlags() (map[string]interface{}, error)
}

type EventPublisherPort interface {
	BroadcastUpdate(flagName string, newValue interface{}) error
}
