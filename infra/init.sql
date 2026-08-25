-- Initialization script for PostgreSQL
-- Table: feature_flags
CREATE TABLE IF NOT EXISTS feature_flags (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) UNIQUE NOT NULL,
    enabled BOOLEAN NOT NULL DEFAULT false,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Insert MVP flags
INSERT INTO feature_flags (name, enabled) VALUES 
('night_mode', false),
('enable_rain', false),
('show_central_tower', false)
ON CONFLICT (name) DO NOTHING;
