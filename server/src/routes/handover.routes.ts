import { Router } from "express";
import { z } from "zod";
import { draftHandover } from "../services/assistant.service.js";
import * as service from "../services/handover.service.js";
import type { AuthenticatedRequest } from "../types/auth.js";
import {
  handoverFields,
  id,
  pageSchema,
  parse,
  patientParams,
  periodInOrder,
} from "../validation.js";

// Mounted behind requireAuth and requirePatientAccess.
export const handoverRouter = Router({ mergeParams: true });

const createSchema = z
  .object(handoverFields)
  .refine(periodInOrder, { path: ["period_end"] });

const generateSchema = z
  .object({
    generation_id: id,
    incoming_nurse_id: handoverFields.incoming_nurse_id,
    period_start: handoverFields.period_start,
    period_end: handoverFields.period_end,
  })
  .refine(periodInOrder, { path: ["period_end"] });

const handoverParams = patientParams.extend({ handoverId: id });

handoverRouter.get("/", async (req, res) => {
  const { patientId } = parse(patientParams, req.params);
  const page = parse(pageSchema, req.query);
  res.json({ handovers: await service.listHandovers(patientId, page) });
});

handoverRouter.post("/", async (req: AuthenticatedRequest, res) => {
  const { patientId } = parse(patientParams, req.params);
  const input = parse(createSchema, req.body);
  res.status(201).json({
    handover: await service.createHandover(req.user!, patientId, input),
  });
});

handoverRouter.post("/generate", async (req: AuthenticatedRequest, res) => {
  const { patientId } = parse(patientParams, req.params);
  const input = parse(generateSchema, req.body);
  const { created, handover } = await draftHandover(req.user!, patientId, input);
  res.status(created ? 201 : 200).json({ handover });
});

handoverRouter.get("/:handoverId", async (req, res) => {
  const { patientId, handoverId } = parse(handoverParams, req.params);
  res.json({ handover: await service.getHandover(patientId, handoverId) });
});

handoverRouter.post(
  "/:handoverId/confirm",
  async (req: AuthenticatedRequest, res) => {
    const { patientId, handoverId } = parse(handoverParams, req.params);
    res.json({
      handover: await service.confirmHandover(req.user!, patientId, handoverId),
    });
  }
);

handoverRouter.post(
  "/:handoverId/acknowledge",
  async (req: AuthenticatedRequest, res) => {
    const { patientId, handoverId } = parse(handoverParams, req.params);
    res.json({
      handover: await service.acknowledgeHandover(
        req.user!,
        patientId,
        handoverId
      ),
    });
  }
);
