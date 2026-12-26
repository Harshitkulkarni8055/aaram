import type { Response, NextFunction } from "express";
import { pool } from "../db/pool.js";
import { parse, patientParams } from "../validation.js";
import type {
  AuthUser,
  AuthenticatedRequest,
} from "../types/auth.js";

/** Filters patients "p" by access; expects $1 = user role, $2 = user ID. */
export const PATIENT_ACCESS_SQL = `
  p.is_active = TRUE
  AND (
    $1 = 'admin'
    OR EXISTS (
      SELECT 1
      FROM patient_assignments pa
      WHERE pa.patient_id = p.id
        AND pa.nurse_id = $2
        AND pa.ended_at IS NULL
        AND pa.assigned_at <= NOW()
    )
  )`;

export async function hasPatientAccess(
  user: AuthUser,
  patientId: string
): Promise<boolean> {
  const result = await pool.query(
    `SELECT 1 FROM patients p WHERE p.id = $3 AND ${PATIENT_ACCESS_SQL}`,
    [user.role, user.id, patientId]
  );
  return result.rows.length > 0;
}

export async function requirePatientAccess(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  if (!req.user) {
    res.status(401).json({
      error: "Authentication required",
    });
    return;
  }

  try {
    const { patientId } = parse(patientParams, req.params);

    if (!(await hasPatientAccess(req.user, patientId))) {
      res.status(404).json({
        error: "Patient not found or unavailable",
      });
      return;
    }

    next();
  } catch (error) {
    next(error);
  }
}