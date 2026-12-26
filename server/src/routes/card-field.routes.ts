import { Router } from "express";
import { z } from "zod";
import { CARD_FIELD_STATUSES } from "../repositories/card-field.repository.js";
import * as service from "../services/card-field.service.js";
import type { AuthenticatedRequest } from "../types/auth.js";
import { id, pageSchema, parse, patientParams } from "../validation.js";

// Mounted behind requireAuth and requirePatientAccess.
export const cardFieldRouter = Router({ mergeParams: true });

const listSchema = pageSchema.extend({
  status: z.enum(CARD_FIELD_STATUSES).default("confirmed"),
});

const confirmSchema = z.object({ supersedes: id.optional() });

const fieldParams = patientParams.extend({ fieldId: id });

cardFieldRouter.get("/", async (req, res) => {
  const { patientId } = parse(patientParams, req.params);
  const { status, ...page } = parse(listSchema, req.query);
  res.json({
    card_fields: await service.listCardFields(patientId, status, page),
  });
});

cardFieldRouter.post(
  "/:fieldId/confirm",
  async (req: AuthenticatedRequest, res) => {
    const { patientId, fieldId } = parse(fieldParams, req.params);
    const { supersedes } = parse(confirmSchema, req.body ?? {});
    res.json({
      card_field: await service.confirmCardField(
        req.user!,
        patientId,
        fieldId,
        supersedes
      ),
    });
  }
);

cardFieldRouter.post(
  "/:fieldId/reject",
  async (req: AuthenticatedRequest, res) => {
    const { patientId, fieldId } = parse(fieldParams, req.params);
    res.json({
      card_field: await service.rejectCardField(req.user!, patientId, fieldId),
    });
  }
);
