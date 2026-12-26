import type { Db } from "../db/transaction.js";
import type { Page } from "../validation.js";

export interface HandoverItem {
  text: string;
  source_observation_ids: string[];
}

export interface NewHandover {
  incoming_nurse_id?: string | undefined;
  period_start: string;
  period_end: string;
  summary: string;
  source_observation_ids: string[];
  /** The points of a generated draft, each citing its notes. */
  items?: HandoverItem[];
  /** Set for generated drafts, so that saving one twice stores it once. */
  generation_id?: string | undefined;
}

export interface Handover {
  id: string;
  patient_id: string;
  summary: string;
  source_observation_ids: string[];
  items: HandoverItem[];
  is_generated: boolean;
  outgoing_nurse_id: string;
  incoming_nurse_id: string | null;
  status: "draft" | "confirmed" | "acknowledged";
}

const SELECT_HANDOVER = `
  SELECT h.id, h.patient_id, h.outgoing_nurse_id,
         (SELECT u.full_name FROM users u WHERE u.id = h.outgoing_nurse_id)
           AS outgoing_nurse_name,
         h.incoming_nurse_id,
         (SELECT u.full_name FROM users u WHERE u.id = h.incoming_nurse_id)
           AS incoming_nurse_name,
         h.period_start, h.period_end, h.summary, h.items, h.status,
         h.generation_id IS NOT NULL AS is_generated,
         h.confirmed_at, h.acknowledged_at, h.created_at,
         ARRAY(
           SELECT hs.observation_id::text FROM handover_sources hs
           WHERE hs.handover_id = h.id
           ORDER BY hs.observation_id
         ) AS source_observation_ids
  FROM handovers h`;

export async function listHandovers(db: Db, patientId: string, page: Page) {
  const result = await db.query<Handover>(
    `${SELECT_HANDOVER}
     WHERE h.patient_id = $1
     ORDER BY h.created_at DESC, h.id DESC
     LIMIT $2 OFFSET $3`,
    [patientId, page.limit, page.offset]
  );
  return result.rows;
}

export async function findHandover(
  db: Db,
  patientId: string,
  handoverId: string
): Promise<Handover | undefined> {
  const result = await db.query<Handover>(
    `${SELECT_HANDOVER} WHERE h.id = $1 AND h.patient_id = $2`,
    [handoverId, patientId]
  );
  return result.rows[0];
}

export async function findByGenerationId(
  db: Db,
  generationId: string
): Promise<Handover | undefined> {
  const result = await db.query<Handover>(
    `${SELECT_HANDOVER} WHERE h.generation_id = $1`,
    [generationId]
  );
  return result.rows[0];
}

export async function lockHandover(db: Db, handoverId: string): Promise<void> {
  await db.query("SELECT 1 FROM handovers WHERE id = $1 FOR UPDATE", [
    handoverId,
  ]);
}

/** Returns undefined if this generation was already saved. */
export async function insertHandover(
  db: Db,
  patientId: string,
  outgoingNurseId: string,
  handover: NewHandover
): Promise<string | undefined> {
  const result = await db.query<{ id: string }>(
    `INSERT INTO handovers
       (patient_id, outgoing_nurse_id, incoming_nurse_id,
        period_start, period_end, summary, generation_id, items)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     ON CONFLICT (generation_id) DO NOTHING
     RETURNING id`,
    [
      patientId,
      outgoingNurseId,
      handover.incoming_nurse_id,
      handover.period_start,
      handover.period_end,
      handover.summary,
      handover.generation_id,
      JSON.stringify(handover.items ?? []),
    ]
  );
  const handoverId = result.rows[0]?.id;
  if (!handoverId) return undefined;

  await db.query(
    `INSERT INTO handover_sources (handover_id, patient_id, observation_id)
     SELECT $1, $2, UNNEST($3::uuid[])`,
    [handoverId, patientId, handover.source_observation_ids]
  );
  return handoverId;
}

export async function confirmHandover(
  db: Db,
  handoverId: string
): Promise<void> {
  await db.query(
    `UPDATE handovers SET status = 'confirmed', confirmed_at = NOW()
     WHERE id = $1`,
    [handoverId]
  );
}

export async function acknowledgeHandover(
  db: Db,
  handoverId: string,
  nurseId: string
): Promise<void> {
  await db.query(
    `UPDATE handovers
     SET status = 'acknowledged', acknowledged_at = NOW(),
         incoming_nurse_id = $2
     WHERE id = $1`,
    [handoverId, nurseId]
  );
}
