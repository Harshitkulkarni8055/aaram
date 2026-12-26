import type { NextFunction, Response } from "express";
import { HttpError } from "../errors.js";
import type { AuthenticatedRequest } from "../types/auth.js";

export function requireAdmin(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): void {
  if (req.user?.role !== "admin") {
    throw new HttpError(403, "Administrator access required");
  }

  next();
}
