import { raw, Router } from "express";
import { z } from "zod";
import { HttpError } from "../errors.js";
import { transcribeNote } from "../services/assistant.service.js";
import { language, parse } from "../validation.js";

// Mounted behind requireAuth and requirePatientAccess, so nothing is read before those.
export const transcriptionRouter = Router({ mergeParams: true });

const querySchema = z.object({ language: language.optional() });

transcriptionRouter.post(
  "/",
  (req, _res, next) => {
    if (!/^audio\/[\w.+-]+/i.test(req.get("Content-Type") ?? "")) {
      throw new HttpError(415, "Send the recording as audio");
    }
    next();
  },
  raw({ type: () => true, limit: "2mb" }),
  async (req, res) => {
    const { language } = parse(querySchema, req.query);
    if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
      throw new HttpError(400, "The recording is empty");
    }
    res.json({ transcription: await transcribeNote(req.body, language) });
  }
);
