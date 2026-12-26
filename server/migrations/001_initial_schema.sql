CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    full_name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'nurse'
        CHECK (role IN ('nurse', 'admin')),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE patients (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    patient_code TEXT NOT NULL UNIQUE,
    full_name TEXT NOT NULL,
    date_of_birth DATE,
    room_number TEXT,
    preferred_language TEXT,
    photo_ref TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE patient_assignments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    patient_id UUID NOT NULL REFERENCES patients(id),
    nurse_id UUID NOT NULL REFERENCES users(id),
    assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    ended_at TIMESTAMPTZ,
    CHECK (ended_at IS NULL OR ended_at >= assigned_at)
);

CREATE UNIQUE INDEX unique_active_assignment
ON patient_assignments(patient_id, nurse_id)
WHERE ended_at IS NULL;

CREATE TABLE observations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    patient_id UUID NOT NULL REFERENCES patients(id),
    author_id UUID NOT NULL REFERENCES users(id),

    capture_type TEXT NOT NULL
        CHECK (capture_type IN ('voice', 'text')),

    raw_transcript TEXT NOT NULL
        CHECK (length(trim(raw_transcript)) > 0),

    audio_ref TEXT,
    language TEXT NOT NULL DEFAULT 'en',

    client_note_id UUID NOT NULL DEFAULT gen_random_uuid(),

    observed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    UNIQUE (author_id, client_note_id),
    UNIQUE (id, patient_id)
);

CREATE TABLE observation_revisions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    observation_id UUID NOT NULL REFERENCES observations(id),
    edited_by UUID NOT NULL REFERENCES users(id),
    revised_text TEXT NOT NULL,
    revision_number INTEGER NOT NULL
        CHECK (revision_number > 0),
    edit_reason TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    UNIQUE (observation_id, revision_number),
    UNIQUE (id, observation_id)
);

CREATE TABLE card_fields (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    patient_id UUID NOT NULL REFERENCES patients(id),
    source_observation_id UUID NOT NULL,
    source_revision_id UUID,

    field_type TEXT NOT NULL CHECK (
        field_type IN (
            'preference',
            'avoid',
            'care_need',
            'family_contact',
            'medical_flag'
        )
    ),

    field_key TEXT NOT NULL,
    field_value TEXT NOT NULL,
    source_excerpt TEXT,

    status TEXT NOT NULL DEFAULT 'pending'
        CHECK (
            status IN (
                'pending',
                'confirmed',
                'rejected',
                'superseded'
            )
        ),

    confirmed_by UUID REFERENCES users(id),
    confirmed_at TIMESTAMPTZ,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    FOREIGN KEY (source_observation_id, patient_id)
        REFERENCES observations(id, patient_id),

    FOREIGN KEY (source_revision_id, source_observation_id)
        REFERENCES observation_revisions(id, observation_id),

    CHECK (
        status <> 'confirmed'
        OR (
            confirmed_by IS NOT NULL
            AND confirmed_at IS NOT NULL
        )
    )
);

CREATE TABLE handovers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    patient_id UUID NOT NULL REFERENCES patients(id),

    outgoing_nurse_id UUID NOT NULL REFERENCES users(id),
    incoming_nurse_id UUID REFERENCES users(id),

    period_start TIMESTAMPTZ NOT NULL,
    period_end TIMESTAMPTZ NOT NULL,

    summary TEXT NOT NULL,

    status TEXT NOT NULL DEFAULT 'draft'
        CHECK (
            status IN (
                'draft',
                'confirmed',
                'acknowledged'
            )
        ),

    confirmed_at TIMESTAMPTZ,
    acknowledged_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CHECK (period_end >= period_start)
);

CREATE TABLE handover_sources (
    handover_id UUID NOT NULL REFERENCES handovers(id),
    observation_id UUID NOT NULL REFERENCES observations(id),

    PRIMARY KEY (handover_id, observation_id)
);

CREATE TABLE processing_jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    observation_id UUID NOT NULL REFERENCES observations(id),
    revision_id UUID,

    job_type TEXT NOT NULL DEFAULT 'structure_note',

    status TEXT NOT NULL DEFAULT 'pending'
        CHECK (
            status IN (
                'pending',
                'processing',
                'completed',
                'failed'
            )
        ),

    attempts INTEGER NOT NULL DEFAULT 0,
    max_attempts INTEGER NOT NULL DEFAULT 3,

    error_message TEXT,
    available_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    started_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    FOREIGN KEY (revision_id, observation_id)
        REFERENCES observation_revisions(id, observation_id)
);

CREATE TABLE visitors (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    patient_id UUID NOT NULL REFERENCES patients(id),
    recorded_by UUID NOT NULL REFERENCES users(id),

    full_name TEXT NOT NULL,
    relationship TEXT,
    visit_purpose TEXT,
    caption TEXT,

    photo_ref TEXT,
    voice_message_ref TEXT,

    consent_given BOOLEAN NOT NULL DEFAULT FALSE,
    consent_at TIMESTAMPTZ,

    visited_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CHECK (
        photo_ref IS NULL
        OR (consent_given AND consent_at IS NOT NULL)
    )
);

CREATE TABLE audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_id UUID REFERENCES users(id),
    patient_id UUID REFERENCES patients(id),

    action TEXT NOT NULL,
    entity_type TEXT NOT NULL,
    entity_id UUID NOT NULL,

    old_values JSONB,
    new_values JSONB,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_assignments_nurse
ON patient_assignments(nurse_id)
WHERE ended_at IS NULL;

CREATE INDEX idx_observations_patient_time
ON observations(patient_id, observed_at DESC);

CREATE INDEX idx_observations_author
ON observations(author_id);

CREATE INDEX idx_card_fields_patient_status
ON card_fields(patient_id, status);

CREATE INDEX idx_card_fields_source
ON card_fields(source_observation_id);

CREATE INDEX idx_handovers_patient
ON handovers(patient_id, created_at DESC);

CREATE INDEX idx_jobs_pending
ON processing_jobs(available_at)
WHERE status = 'pending';

CREATE INDEX idx_visitors_patient
ON visitors(patient_id, visited_at DESC);

CREATE INDEX idx_audit_patient
ON audit_logs(patient_id, created_at DESC);

CREATE INDEX idx_observations_search
ON observations USING GIN (
    to_tsvector('simple', raw_transcript)
);

CREATE INDEX idx_revisions_search
ON observation_revisions USING GIN (
    to_tsvector('simple', revised_text)
);

CREATE INDEX idx_card_fields_search
ON card_fields USING GIN (
    to_tsvector('simple', field_key || ' ' || field_value)
);
