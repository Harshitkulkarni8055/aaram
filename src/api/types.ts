// What the server sends. The full list is in server/docs/FRONTEND_INTEGRATION.md on the backend branch.
export type ApiUser = { id: string; full_name: string; email: string; role: 'nurse' | 'admin' };

export type ApiPatient = {
  id: string; full_name: string; date_of_birth: string | null; room_number: string | null; preferred_language: string | null;
};

export type ApiAssignment = { nurse_id: string; nurse_name: string; ended_at: string | null };

export type ApiNote = {
  id: string; patient_id: string; author_id: string; author_name: string; capture_type: 'voice' | 'text';
  current_text: string; language: string; observed_at: string;
};

export type FieldType = 'preference' | 'avoid' | 'care_need' | 'family_contact' | 'medical_flag';

export type ApiFact = {
  id: string; source_observation_id: string; field_type: FieldType; field_key: string; field_value: string;
  source_excerpt: string | null; status: 'pending' | 'confirmed' | 'rejected';
  confirmed_by: string | null; confirmed_by_name: string | null; confirmed_at: string | null;
  conflicting_field: { id: string; field_type: FieldType; field_value: string } | null;
};

export type ApiHandover = {
  id: string; patient_id: string; outgoing_nurse_id: string; outgoing_nurse_name: string;
  incoming_nurse_id: string | null; incoming_nurse_name: string | null; period_end: string; summary: string;
  status: 'draft' | 'confirmed' | 'acknowledged'; acknowledged_at: string | null; created_at: string;
  items: { text: string; source_observation_ids: string[] }[];
};

export type ApiAnswer = {
  text: string; enough_information: boolean; uses_unconfirmed: boolean;
  citations: {
    observation_id: string; card_field_id: string | null; text: string; observed_at: string; author_name: string;
    status: 'confirmed' | 'unconfirmed';
  }[];
  conflicts: { texts: string[] }[];
};

export type ApiContact = { full_name: string; relationship: string; email: string; phone: string; updated_at: string };

export type ApiVisitor = {
  id: string; patient_id: string; full_name: string; relationship: string | null; visited_at: string;
  check_status: 'not_checked' | 'waiting' | 'approved' | 'refused'; check_method: 'email' | 'phone' | null;
  check_contact_name: string | null; checked_by_name: string | null; checked_at: string | null;
  check_email_sent_at: string | null; check_expires_at: string | null;
};

export type PatientRecord = {
  visitors: ApiVisitor[]; contact: ApiContact | null;
  patient: ApiPatient; notes: ApiNote[]; facts: ApiFact[]; handovers: ApiHandover[]; assignments: ApiAssignment[];
};
