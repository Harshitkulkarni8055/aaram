import { createHash, randomBytes } from "node:crypto";
import { env } from "../config/env.js";
import { pool } from "../db/pool.js";
import { withTransaction, type Db } from "../db/transaction.js";
import { HttpError } from "../errors.js";
import { sendMail } from "../mailer.js";
import { recordAudit } from "../repositories/audit.repository.js";
import { findContact, type Contact } from "../repositories/contact.repository.js";
import { lockPatient } from "../repositories/patient.repository.js";
import * as checks from "../repositories/visitor-check.repository.js";
import { findVisitor } from "../repositories/visitor.repository.js";
import type { AuthUser } from "../types/auth.js";

const hash = (token: string) =>
  createHash("sha256").update(token).digest("hex");

/** Line breaks could pass for a paragraph or link written by the home. */
const oneLine = (text: string) => text.replace(/\s+/g, " ");

export const firstName = (name: string) => name.trim().split(/\s+/)[0]!;

interface Request {
  contact: Contact;
  token: string;
}

/** Saves the question. Call askContact after the transaction, so the link works. */
export async function prepareCheck(
  db: Db,
  visitorId: string,
  contact: Contact
): Promise<Request> {
  const token = randomBytes(32).toString("base64url");
  await checks.startCheck(db, visitorId, contact.full_name, hash(token));
  return { contact, token };
}

/** A failure is logged and shows as check_email_sent_at: null. The visitor stays saved. */
export async function askContact(
  { contact, token }: Request,
  visitor: { full_name: string; relationship?: string | null | undefined },
  patientName: string
): Promise<void> {
  const patient = firstName(patientName);
  const claims = visitor.relationship
    ? `They say their relationship is: ${oneLine(visitor.relationship)}\n`
    : "";
  try {
    await sendMail(
      contact.email,
      "Do you know this visitor?",
      `Hello ${contact.full_name},

You are the first contact for ${patient} at the care home. Someone new wants to visit ${patient}.

Name: ${oneLine(visitor.full_name)}
${claims}
Open this link to say whether you know them:
${env.PUBLIC_URL}/visitor-check/${token}

The link works once, for 24 hours. If you are not sure, answer No or call the care home. Do not forward this email.`
    );
    await checks.markEmailSent(pool, hash(token));
  } catch (error) {
    // The code only: mail errors can repeat the address.
    const { code, message } = error as Error & { code?: string };
    console.error("Visitor check email failed:", code ?? (env.MAIL_USER && env.MAIL_APP_PASSWORD ? "unknown" : message));
  }
}

async function lockUnanswered(db: Db, patientId: string, visitorId: string) {
  // Before reading the contact, so a change of contact cannot miss a link made at the same moment.
  await lockPatient(db, patientId);
  const visitor = await checks.lockVisitor(db, patientId, visitorId);
  if (!visitor) throw new HttpError(404, "Visitor not found");
  if (visitor.check_status === "approved" || visitor.check_status === "refused") {
    throw new HttpError(409, "The first contact has already answered");
  }
  const contact = await findContact(db, patientId);
  if (!contact) throw new HttpError(409, "This patient has no first contact");
  return { visitor, contact };
}

export async function resendCheck(
  user: AuthUser,
  patientId: string,
  visitorId: string,
  patientName: string
) {
  const { request, visitor } = await withTransaction(async (db) => {
    const { visitor, contact } = await lockUnanswered(db, patientId, visitorId);
    if (visitor.just_sent) {
      throw new HttpError(409, "An email was just sent. Wait a minute");
    }
    const request = await prepareCheck(db, visitorId, contact);
    await recordAudit(db, {
      actorId: user.id,
      patientId,
      action: "visitor.check_requested",
      entityType: "visitor",
      entityId: visitorId,
    });
    return { request, visitor };
  });
  await askContact(request, visitor, patientName);
  return findVisitor(pool, visitorId);
}

export async function recordPhoneCheck(
  user: AuthUser,
  patientId: string,
  visitorId: string,
  { known, contact_updated_at }: { known: boolean; contact_updated_at: string }
) {
  return withTransaction(async (db) => {
    const { contact } = await lockUnanswered(db, patientId, visitorId);
    if (contact.updated_at.toISOString() !== contact_updated_at) {
      throw new HttpError(409, "The first contact has changed. Check who to call");
    }
    const answer = known ? "approved" : "refused";
    await checks.answerByPhone(db, visitorId, user.id, contact.full_name, answer);
    await recordAudit(db, {
      actorId: user.id,
      patientId,
      action: `visitor.${answer}`,
      entityType: "visitor",
      entityId: visitorId,
      newValues: { method: "phone", contact_name: contact.full_name },
    });
    return findVisitor(db, visitorId);
  });
}

export const openCheck = (token: string) =>
  checks.findOpenCheck(pool, hash(token));

/** Returns false if the link no longer works. */
export async function answerCheck(token: string, known: boolean): Promise<boolean> {
  return withTransaction(async (db) => {
    const check = await checks.findOpenCheck(db, hash(token));
    const answer = known ? "approved" : "refused";
    if (!check || !(await checks.answerByEmail(db, hash(token), answer))) return false;
    await recordAudit(db, {
      actorId: null,
      patientId: check.patient_id,
      action: `visitor.${answer}`,
      entityType: "visitor",
      entityId: check.id,
      newValues: { method: "email" },
    });
    return true;
  });
}
