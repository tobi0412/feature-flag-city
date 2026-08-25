package core

import "sync"

type featureFlagUseCase struct {
	store     FeatureFlagStorePort
	publisher EventPublisherPort
	cache     map[string]interface{}
	mu        sync.RWMutex
}

func NewFeatureFlagUseCase(store FeatureFlagStorePort, publisher EventPublisherPort) FeatureFlagUseCase {
	return &featureFlagUseCase{
		store:     store,
		publisher: publisher,
		cache:     nil, // Will be initialized on first call
	}
}

func (uc *featureFlagUseCase) GetInitialState() (map[string]interface{}, error) {
	uc.mu.Lock()
	defer uc.mu.Unlock()

	if uc.cache == nil {
		flags, err := uc.store.LoadAllFlags()
		if err != nil {
			return nil, err
		}
		uc.cache = flags
	}

	// Return a copy to prevent external mutation
	copy := make(map[string]interface{})
	for k, v := range uc.cache {
		copy[k] = v
	}
	return copy, nil
}

func (uc *featureFlagUseCase) HandleFlagUpdate(flagName string, newValue interface{}) error {
	uc.mu.Lock()
	if uc.cache != nil {
		uc.cache[flagName] = newValue
	}
	uc.mu.Unlock()

	return uc.publisher.BroadcastUpdate(flagName, newValue)
}
