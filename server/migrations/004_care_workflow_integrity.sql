-- Handover sources must belong to the handover's own patient.
ALTER TABLE handovers
ADD CONSTRAINT handovers_id_patient_unique UNIQUE (id, patient_id);

ALTER TABLE handover_sources ADD COLUMN patient_id UUID;

UPDATE handover_sources hs
SET patient_id = h.patient_id
FROM handovers h
WHERE h.id = hs.handover_id;

ALTER TABLE handover_sources
ALTER COLUMN patient_id SET NOT NULL,
ADD CONSTRAINT handover_sources_handover_patient_fk
    FOREIGN KEY (handover_id, patient_id)
    REFERENCES handovers(id, patient_id),
ADD CONSTRAINT handover_sources_observation_patient_fk
    FOREIGN KEY (observation_id, patient_id)
    REFERENCES observations(id, patient_id);

ALTER TABLE handovers
ADD CONSTRAINT handovers_different_nurses
    CHECK (incoming_nurse_id <> outgoing_nurse_id),
ADD CONSTRAINT handovers_status_timestamps
    CHECK (
        (status = 'draft' OR confirmed_at IS NOT NULL)
        AND (
            status <> 'acknowledged'
            OR (
                acknowledged_at IS NOT NULL
                AND incoming_nurse_id IS NOT NULL
            )
        )
    );

-- One confirmed fact per topic; replacing it requires superseding the old one.
CREATE UNIQUE INDEX unique_confirmed_card_field
ON card_fields(patient_id, field_type, LOWER(field_key))
WHERE status = 'confirmed';

ALTER TABLE visitors
ADD CONSTRAINT visitors_voice_consent
    CHECK (
        voice_message_ref IS NULL
        OR (consent_given AND consent_at IS NOT NULL)
    );

CREATE FUNCTION reject_immutable_change() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION '% records are immutable', TG_TABLE_NAME;
END
$$;

CREATE TRIGGER observations_original_immutable
BEFORE UPDATE OF id, patient_id, author_id, raw_transcript OR DELETE
ON observations
FOR EACH ROW EXECUTE FUNCTION reject_immutable_change();

CREATE TRIGGER observation_revisions_immutable
BEFORE UPDATE OR DELETE ON observation_revisions
FOR EACH ROW EXECUTE FUNCTION reject_immutable_change();

CREATE TRIGGER audit_logs_immutable
BEFORE UPDATE OR DELETE ON audit_logs
FOR EACH ROW EXECUTE FUNCTION reject_immutable_change();
