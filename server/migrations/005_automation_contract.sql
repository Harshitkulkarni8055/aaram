-- Leases let a job be reclaimed when its worker disappears.
ALTER TABLE processing_jobs
ADD COLUMN lease_token UUID,
ADD COLUMN lease_expires_at TIMESTAMPTZ;

UPDATE processing_jobs SET status = 'pending' WHERE status = 'processing';

ALTER TABLE processing_jobs
ADD CONSTRAINT processing_jobs_lease
    CHECK (
        (status = 'processing') = (lease_token IS NOT NULL)
        AND (status = 'processing') = (lease_expires_at IS NOT NULL)
    ),
ADD CONSTRAINT processing_jobs_id_observation_unique
    UNIQUE (id, observation_id);

-- One job per note version. NULL means the original note.
CREATE UNIQUE INDEX unique_job_per_note_version
ON processing_jobs(observation_id, revision_id, job_type) NULLS NOT DISTINCT;

CREATE INDEX idx_jobs_leased
ON processing_jobs(lease_expires_at)
WHERE status = 'processing';

-- The job must concern the same note that the fact cites.
ALTER TABLE card_fields
ADD COLUMN processing_job_id UUID,
ADD CONSTRAINT card_fields_job_observation_fk
    FOREIGN KEY (processing_job_id, source_observation_id)
    REFERENCES processing_jobs(id, observation_id);

CREATE UNIQUE INDEX unique_pending_card_field
ON card_fields(
    patient_id, field_type, LOWER(field_key), MD5(LOWER(field_value))
)
WHERE status = 'pending';

CREATE FUNCTION require_pending_automation() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION 'Automated card fields must start pending';
END
$$;

CREATE TRIGGER card_fields_automation_pending
BEFORE INSERT ON card_fields
FOR EACH ROW
WHEN (NEW.processing_job_id IS NOT NULL AND NEW.status <> 'pending')
EXECUTE FUNCTION require_pending_automation();

CREATE TRIGGER card_fields_content_immutable
BEFORE UPDATE OF patient_id, source_observation_id, source_revision_id,
    processing_job_id, field_type, field_key, field_value, source_excerpt
ON card_fields
FOR EACH ROW EXECUTE FUNCTION reject_immutable_change();

-- Set only for generated drafts; makes saving them idempotent.
ALTER TABLE handovers ADD COLUMN generation_id UUID UNIQUE;
