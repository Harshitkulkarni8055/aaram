import { Router } from "express";
import { z } from "zod";
import { login, logout } from "../services/auth.service.js";
import {
  requireAuth,
} from "../middleware/auth.middleware.js";
import {
  clearLoginAttempts,
  consumeLoginAttempt,
} from "../middleware/login-rate-limit.js";
import type {
  AuthenticatedRequest,
} from "../types/auth.js";

export const authRouter = Router();

const loginSchema = z.object({
  email: z.email().max(254),
  // bcrypt ignores everything past 72 bytes.
  password: z
    .string()
    .min(1)
    .refine((value) => Buffer.byteLength(value) <= 72),
});

authRouter.post("/login", async (req, res, next) => {
  const parsed = loginSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({
      error: "Invalid email or password format",
    });
    return;
  }

  const { email, password } = parsed.data;
  const ip = req.ip ?? "unknown";
  const retryAfter = await consumeLoginAttempt(ip, email);

  if (retryAfter > 0) {
    res.setHeader("Retry-After", retryAfter);
    res.status(429).json({
      error: "Too many login attempts. Try again later.",
    });
    return;
  }

  try {
    const result = await login(
      email,
      password
    );

    if (!result) {
      res.status(401).json({
        error: "Invalid email or password",
      });
      return;
    }

    await clearLoginAttempts(ip, email);

    res.setHeader("Cache-Control", "no-store");
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
});

authRouter.post(
  "/logout",
  requireAuth,
  async (req: AuthenticatedRequest, res) => {
    const { jti, exp } = req.token!;
    await logout(jti, exp);
    res.status(204).end();
  }
);

authRouter.get(
  "/me",
  requireAuth,
  (req: AuthenticatedRequest, res) => {
    res.setHeader("Cache-Control", "no-store");

    res.json({
      user: req.user,
    });
  }
);