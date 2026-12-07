package core

type featureFlagUseCase struct {
	store     FeatureFlagStorePort
	publisher EventPublisherPort
}

func NewFeatureFlagUseCase(store FeatureFlagStorePort, publisher EventPublisherPort) FeatureFlagUseCase {
	return &featureFlagUseCase{
		store:     store,
		publisher: publisher,
	}
}

func (uc *featureFlagUseCase) GetInitialState() (map[string]interface{}, error) {
	return uc.store.LoadAllFlags()
}

func (uc *featureFlagUseCase) HandleFlagUpdate(flagName string, newValue interface{}) error {
	return uc.publisher.BroadcastUpdate(flagName, newValue)
}
