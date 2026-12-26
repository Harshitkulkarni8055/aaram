import { Router } from "express";
import { z } from "zod";
import { ask } from "../services/assistant.service.js";
import type { AuthenticatedRequest } from "../types/auth.js";
import { parse, patientParams, text } from "../validation.js";

// Mounted behind requireAuth and requirePatientAccess.
export const questionRouter = Router({ mergeParams: true });

const askSchema = z.object({ question: text(500) });

questionRouter.post("/", async (req: AuthenticatedRequest, res) => {
  const { patientId } = parse(patientParams, req.params);
  const { question } = parse(askSchema, req.body);
  res.json({ answer: await ask(req.user!, patientId, question) });
});
