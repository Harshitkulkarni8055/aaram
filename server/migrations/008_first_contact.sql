-- The one person outside the home who is called first, and who vouches for new visitors.
CREATE TABLE patient_contacts (
    patient_id UUID PRIMARY KEY REFERENCES patients(id),
    full_name TEXT NOT NULL CHECK (length(trim(full_name)) > 0),
    relationship TEXT NOT NULL CHECK (length(trim(relationship)) > 0),
    email TEXT NOT NULL,
    phone TEXT NOT NULL,
    updated_by UUID NOT NULL REFERENCES users(id),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE visitors
ADD COLUMN check_status TEXT NOT NULL DEFAULT 'not_checked'
    CHECK (check_status IN ('not_checked', 'waiting', 'approved', 'refused')),
ADD COLUMN check_method TEXT CHECK (check_method IN ('email', 'phone')),
ADD COLUMN check_contact_name TEXT, -- who was asked, even if the contact changes later
ADD COLUMN checked_by UUID REFERENCES users(id), -- the nurse who called; null for an answer by email
ADD COLUMN checked_at TIMESTAMPTZ,
ADD COLUMN check_token_hash TEXT UNIQUE, -- the link itself is never stored
ADD COLUMN check_expires_at TIMESTAMPTZ,
ADD COLUMN check_email_sent_at TIMESTAMPTZ,
ADD CONSTRAINT visitors_check_answer CHECK (
    CASE WHEN check_status IN ('approved', 'refused')
    THEN checked_at IS NOT NULL AND check_method IS NOT NULL
        AND check_contact_name IS NOT NULL AND check_token_hash IS NULL
        AND (check_method = 'phone') = (checked_by IS NOT NULL)
    ELSE checked_at IS NULL AND check_method IS NULL AND checked_by IS NULL END
);
