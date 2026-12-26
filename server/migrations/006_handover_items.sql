-- The points of a generated handover, each with the notes behind it:
-- [{ "text": "...", "source_observation_ids": ["..."] }]
ALTER TABLE handovers
ADD COLUMN items JSONB NOT NULL DEFAULT '[]'
    CONSTRAINT handovers_items_array CHECK (jsonb_typeof(items) = 'array');
