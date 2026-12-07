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
