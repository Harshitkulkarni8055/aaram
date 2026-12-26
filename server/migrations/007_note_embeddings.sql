-- requires extension: vector
-- A superuser enables it once per database: CREATE EXTENSION vector;

-- Search data derived from notes, kept apart from the immutable originals.
CREATE TABLE note_embeddings (
    observation_id UUID NOT NULL,
    revision_id UUID, -- NULL: the original note
    patient_id UUID NOT NULL,
    model TEXT NOT NULL CHECK (length(trim(model)) > 0),
    embedding public.vector(768) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT unique_embedding_per_version_model
        UNIQUE NULLS NOT DISTINCT (observation_id, revision_id, model),
    FOREIGN KEY (observation_id, patient_id)
        REFERENCES observations(id, patient_id),
    FOREIGN KEY (revision_id, observation_id)
        REFERENCES observation_revisions(id, observation_id)
);

CREATE INDEX idx_note_embeddings_patient
ON note_embeddings(patient_id, model);
