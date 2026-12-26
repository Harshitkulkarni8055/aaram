INSERT INTO patients (
    id, patient_code, full_name,
    date_of_birth, room_number, preferred_language
)
VALUES
(
    '10000000-0000-4000-8000-000000000001',
    'P001', 'Lakshmi Devi',
    '1948-05-12', '101', 'te'
),
(
    '10000000-0000-4000-8000-000000000002',
    'P002', 'Ramesh Rao',
    '1952-08-21', '102', 'en'
),
(
    '10000000-0000-4000-8000-000000000003',
    'P003', 'Savitri Amma',
    '1945-03-15', '103', 'te'
),
(
    '10000000-0000-4000-8000-000000000004',
    'P004', 'Mohammed Ahmed',
    '1950-11-09', '104', 'hi'
),
(
    '10000000-0000-4000-8000-000000000005',
    'P005', 'Joseph Thomas',
    '1955-01-27', '105', 'en'
)
ON CONFLICT (id) DO NOTHING;

-- Skips pairs that ever existed, so ended assignments stay ended.
INSERT INTO patient_assignments (patient_id, nurse_id)
SELECT v.patient_id, v.nurse_id
FROM (
    VALUES
    ('10000000-0000-4000-8000-000000000001'::uuid,
     '00000000-0000-4000-8000-000000000002'::uuid),
    ('10000000-0000-4000-8000-000000000002'::uuid,
     '00000000-0000-4000-8000-000000000002'::uuid),
    ('10000000-0000-4000-8000-000000000003'::uuid,
     '00000000-0000-4000-8000-000000000003'::uuid),
    ('10000000-0000-4000-8000-000000000004'::uuid,
     '00000000-0000-4000-8000-000000000003'::uuid),
    ('10000000-0000-4000-8000-000000000005'::uuid,
     '00000000-0000-4000-8000-000000000004'::uuid),
    ('10000000-0000-4000-8000-000000000001'::uuid,
     '00000000-0000-4000-8000-000000000004'::uuid),
    ('10000000-0000-4000-8000-000000000003'::uuid,
     '00000000-0000-4000-8000-000000000002'::uuid),
    ('10000000-0000-4000-8000-000000000005'::uuid,
     '00000000-0000-4000-8000-000000000003'::uuid)
) AS v (patient_id, nurse_id)
WHERE NOT EXISTS (
    SELECT 1
    FROM patient_assignments pa
    WHERE pa.patient_id = v.patient_id
      AND pa.nurse_id = v.nurse_id
);

INSERT INTO observations (
    id, patient_id, author_id,
    capture_type, raw_transcript,
    language, observed_at
)
VALUES
(
    '20000000-0000-4000-8000-000000000001',
    '10000000-0000-4000-8000-000000000001',
    '00000000-0000-4000-8000-000000000002',
    'text',
    'Lakshmi prefers warm milk before sleeping. Loud television makes her uncomfortable.',
    'en', NOW() - INTERVAL '3 days'
),
(
    '20000000-0000-4000-8000-000000000002',
    '10000000-0000-4000-8000-000000000001',
    '00000000-0000-4000-8000-000000000004',
    'text',
    'Lakshmi refused milk tonight and requested warm water instead.',
    'en', NOW() - INTERVAL '1 day'
),
(
    '20000000-0000-4000-8000-000000000003',
    '10000000-0000-4000-8000-000000000002',
    '00000000-0000-4000-8000-000000000002',
    'text',
    'Ramesh enjoys reading the newspaper after breakfast and requires assistance while walking.',
    'en', NOW() - INTERVAL '2 days'
),
(
    '20000000-0000-4000-8000-000000000004',
    '10000000-0000-4000-8000-000000000003',
    '00000000-0000-4000-8000-000000000003',
    'text',
    'Savitri becomes anxious in unfamiliar surroundings. Familiar devotional music helps her relax.',
    'en', NOW() - INTERVAL '1 day'
),
(
    '20000000-0000-4000-8000-000000000005',
    '10000000-0000-4000-8000-000000000004',
    '00000000-0000-4000-8000-000000000003',
    'text',
    'Ahmed prefers conversations in Hindi. He requested a quiet room during afternoon rest.',
    'en', NOW() - INTERVAL '5 hours'
),
(
    '20000000-0000-4000-8000-000000000006',
    '10000000-0000-4000-8000-000000000005',
    '00000000-0000-4000-8000-000000000004',
    'text',
    'Joseph enjoys listening to classical music. His daughter usually visits on Sundays.',
    'en', NOW() - INTERVAL '3 hours'
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO observation_revisions (
    id, observation_id, edited_by,
    revised_text, revision_number, edit_reason
)
VALUES (
    '30000000-0000-4000-8000-000000000001',
    '20000000-0000-4000-8000-000000000003',
    '00000000-0000-4000-8000-000000000002',
    'Ramesh enjoys reading the newspaper after breakfast and requires assistance while walking longer distances.',
    1,
    'Clarified mobility assistance requirement'
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO card_fields (
    id, patient_id, source_observation_id,
    field_type, field_key, field_value,
    source_excerpt, status,
    confirmed_by, confirmed_at
)
VALUES
(
    '40000000-0000-4000-8000-000000000001',
    '10000000-0000-4000-8000-000000000001',
    '20000000-0000-4000-8000-000000000001',
    'preference', 'bedtime_drink', 'Warm milk',
    'prefers warm milk before sleeping',
    'confirmed',
    '00000000-0000-4000-8000-000000000002',
    NOW()
),
(
    '40000000-0000-4000-8000-000000000002',
    '10000000-0000-4000-8000-000000000001',
    '20000000-0000-4000-8000-000000000001',
    'avoid', 'noise', 'Loud television',
    'Loud television makes her uncomfortable',
    'confirmed',
    '00000000-0000-4000-8000-000000000002',
    NOW()
),
(
    '40000000-0000-4000-8000-000000000003',
    '10000000-0000-4000-8000-000000000001',
    '20000000-0000-4000-8000-000000000002',
    'preference', 'bedtime_drink', 'Warm water',
    'requested warm water instead',
    'pending', NULL, NULL
),
(
    '40000000-0000-4000-8000-000000000004',
    '10000000-0000-4000-8000-000000000003',
    '20000000-0000-4000-8000-000000000004',
    'preference', 'calming_activity', 'Devotional music',
    'Familiar devotional music helps her relax',
    'pending', NULL, NULL
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO processing_jobs (
    id, observation_id, job_type, status
)
VALUES
(
    '50000000-0000-4000-8000-000000000001',
    '20000000-0000-4000-8000-000000000005',
    'structure_note', 'pending'
),
(
    '50000000-0000-4000-8000-000000000002',
    '20000000-0000-4000-8000-000000000006',
    'structure_note', 'pending'
)
ON CONFLICT (id) DO NOTHING;

-- Access-control cases: an inactive patient and an ended assignment.
INSERT INTO patients (
    id, patient_code, full_name,
    date_of_birth, room_number, preferred_language, is_active
)
VALUES (
    '10000000-0000-4000-8000-000000000006',
    'P006', 'Kamala Bai',
    '1943-07-30', NULL, 'hi', FALSE
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO patient_assignments (
    id, patient_id, nurse_id, assigned_at, ended_at
)
VALUES
(
    '60000000-0000-4000-8000-000000000001',
    '10000000-0000-4000-8000-000000000002',
    '00000000-0000-4000-8000-000000000004',
    NOW() - INTERVAL '7 days', NOW() - INTERVAL '2 days'
),
(
    '60000000-0000-4000-8000-000000000002',
    '10000000-0000-4000-8000-000000000006',
    '00000000-0000-4000-8000-000000000002',
    NOW() - INTERVAL '7 days', NULL
)
ON CONFLICT DO NOTHING;

INSERT INTO handovers (
    id, patient_id, outgoing_nurse_id, incoming_nurse_id,
    period_start, period_end, summary, status, confirmed_at
)
VALUES
(
    '70000000-0000-4000-8000-000000000001',
    '10000000-0000-4000-8000-000000000001',
    '00000000-0000-4000-8000-000000000004',
    '00000000-0000-4000-8000-000000000002',
    NOW() - INTERVAL '30 hours', NOW() - INTERVAL '20 hours',
    'Lakshmi refused milk at bedtime and requested warm water instead.',
    'confirmed', NOW() - INTERVAL '20 hours'
),
(
    '70000000-0000-4000-8000-000000000002',
    '10000000-0000-4000-8000-000000000003',
    '00000000-0000-4000-8000-000000000003',
    '00000000-0000-4000-8000-000000000002',
    NOW() - INTERVAL '30 hours', NOW() - INTERVAL '20 hours',
    'Savitri was anxious in unfamiliar surroundings. Devotional music helped her relax.',
    'draft', NULL
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO handover_sources (handover_id, observation_id, patient_id)
VALUES
('70000000-0000-4000-8000-000000000001',
 '20000000-0000-4000-8000-000000000002',
 '10000000-0000-4000-8000-000000000001'),

('70000000-0000-4000-8000-000000000002',
 '20000000-0000-4000-8000-000000000004',
 '10000000-0000-4000-8000-000000000003')
ON CONFLICT DO NOTHING;

INSERT INTO visitors (
    id, patient_id, recorded_by,
    full_name, relationship, visit_purpose, visited_at
)
VALUES (
    '80000000-0000-4000-8000-000000000001',
    '10000000-0000-4000-8000-000000000005',
    '00000000-0000-4000-8000-000000000004',
    'Mary Thomas', 'Daughter', 'Weekly family visit',
    NOW() - INTERVAL '2 days'
)
ON CONFLICT (id) DO NOTHING;
