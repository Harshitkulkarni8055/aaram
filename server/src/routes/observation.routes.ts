import { randomUUID } from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import * as service from "../services/observation.service.js";
import type { AuthenticatedRequest } from "../types/auth.js";
import {
  id,
  language,
  mediaRef,
  pageSchema,
  parse,
  patientParams,
  text,
  timestamp,
} from "../validation.js";

// Mounted behind requireAuth and requirePatientAccess.
export const observationRouter = Router({ mergeParams: true });

const createSchema = z
  .object({
    capture_type: z.enum(["voice", "text"]),
    raw_transcript: text(10_000),
    audio_ref: mediaRef.optional(),
    language: language.default("en"),
    client_note_id: id.default(() => randomUUID()),
    observed_at: timestamp().optional(),
  })
  .refine((note) => !note.audio_ref || note.capture_type === "voice", {
    path: ["audio_ref"],
  });

const revisionSchema = z.object({
  revised_text: text(10_000),
  edit_reason: text(500).optional(),
});

const observationParams = patientParams.extend({ observationId: id });

observationRouter.get("/", async (req, res) => {
  const { patientId } = parse(patientParams, req.params);
  const page = parse(pageSchema, req.query);
  res.json({ observations: await service.listObservations(patientId, page) });
});

observationRouter.post("/", async (req: AuthenticatedRequest, res) => {
  const { patientId } = parse(patientParams, req.params);
  const note = parse(createSchema, req.body);
  const { created, observation } = await service.createObservation(
    req.user!,
    patientId,
    note
  );
  res.status(created ? 201 : 200).json({ observation });
});

observationRouter.get("/:observationId", async (req, res) => {
  const { patientId, observationId } = parse(observationParams, req.params);
  res.json({
    observation: await service.getObservation(patientId, observationId),
  });
});

observationRouter.post(
  "/:observationId/revisions",
  async (req: AuthenticatedRequest, res) => {
    const { patientId, observationId } = parse(observationParams, req.params);
    const input = parse(revisionSchema, req.body);
    res.status(201).json({
      revision: await service.reviseObservation(
        req.user!,
        patientId,
        observationId,
        input
      ),
    });
  }
);
