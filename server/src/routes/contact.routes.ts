import { Router } from "express";
import { z } from "zod";
import { requireAdmin } from "../middleware/require-admin.middleware.js";
import * as service from "../services/contact.service.js";
import type { AuthenticatedRequest } from "../types/auth.js";
import { parse, patientParams, text } from "../validation.js";

// Mounted behind requireAuth and requirePatientAccess.
export const contactRouter = Router({ mergeParams: true });

const contactSchema = z.object({
  full_name: text(200),
  relationship: text(100),
  email: z.string().trim().max(254).pipe(z.email()),
  phone: z.string().trim().regex(/^\+?[0-9][0-9 -]{6,19}$/),
});

contactRouter.get("/", async (req, res) => {
  const { patientId } = parse(patientParams, req.params);
  res.json({ contact: await service.getContact(patientId) });
});

// Administrators only: whoever sets this address decides who can approve visitors.
contactRouter.put("/", requireAdmin, async (req: AuthenticatedRequest, res) => {
  const { patientId } = parse(patientParams, req.params);
  const input = parse(contactSchema, req.body);
  res.json({ contact: await service.setContact(req.user!, patientId, input) });
});
