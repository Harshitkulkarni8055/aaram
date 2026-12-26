import { Router } from "express";
import { z } from "zod";
import { recordPhoneCheck, resendCheck } from "../services/visitor-check.service.js";
import { getPatient } from "../services/patient.service.js";
import * as service from "../services/visitor.service.js";
import type { AuthenticatedRequest } from "../types/auth.js";
import {
  id,
  mediaRef,
  pageSchema,
  parse,
  patientParams,
  text,
  timestamp,
} from "../validation.js";

// Mounted behind requireAuth and requirePatientAccess.
export const visitorRouter = Router({ mergeParams: true });

const createSchema = z
  .object({
    full_name: text(200),
    relationship: text(100).optional(),
    visit_purpose: text(500).optional(),
    caption: text(500).optional(),
    photo_ref: mediaRef.optional(),
    voice_message_ref: mediaRef.optional(),
    consent_given: z.boolean().default(false),
    visited_at: timestamp().optional(),
  })
  .refine(
    (visitor) =>
      visitor.consent_given ||
      !(visitor.photo_ref || visitor.voice_message_ref),
    { path: ["consent_given"] }
  );

visitorRouter.get("/", async (req, res) => {
  const { patientId } = parse(patientParams, req.params);
  const page = parse(pageSchema, req.query);
  res.json({ visitors: await service.listVisitors(patientId, page) });
});

visitorRouter.post("/", async (req: AuthenticatedRequest, res) => {
  const { patientId } = parse(patientParams, req.params);
  const input = parse(createSchema, req.body);
  res.status(201).json({
    visitor: await service.createVisitor(req.user!, patientId, input),
  });
});

// updated_at of the contact on the nurse's screen, so an answer is never saved under another name.
const phoneSchema = z.object({
  known: z.boolean(),
  contact_updated_at: timestamp(),
});

const visitorParams = patientParams.extend({ visitorId: id });

visitorRouter.post("/:visitorId/check-email", async (req: AuthenticatedRequest, res) => {
  const { patientId, visitorId } = parse(visitorParams, req.params);
  const patient = await getPatient(patientId);
  res.json({
    visitor: await resendCheck(req.user!, patientId, visitorId, patient!.full_name),
  });
});

visitorRouter.post("/:visitorId/check-phone", async (req: AuthenticatedRequest, res) => {
  const { patientId, visitorId } = parse(visitorParams, req.params);
  const input = parse(phoneSchema, req.body);
  res.json({
    visitor: await recordPhoneCheck(req.user!, patientId, visitorId, input),
  });
});
