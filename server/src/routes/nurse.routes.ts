import { Router } from "express";
import { requireAuth } from "../middleware/auth.middleware.js";
import { requireAdmin } from "../middleware/require-admin.middleware.js";
import { listNurses } from "../services/patient.service.js";
import { pageSchema, parse } from "../validation.js";

export const nurseRouter = Router();

nurseRouter.get("/", requireAuth, requireAdmin, async (req, res) => {
  const page = parse(pageSchema, req.query);
  res.setHeader("Cache-Control", "no-store");
  res.json({ nurses: await listNurses(page) });
});
