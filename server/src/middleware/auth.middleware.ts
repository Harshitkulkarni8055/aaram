import jwt from "jsonwebtoken";
import type { Response, NextFunction } from "express";
import { z } from "zod";
import { env } from "../config/env.js";
import { pool } from "../db/pool.js";
import type {
  AuthUser,
  AuthenticatedRequest,
} from "../types/auth.js";

const claimsSchema = z.object({
  sub: z.uuid(),
  jti: z.uuid(),
  exp: z.number(),
});

export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authorization = req.headers.authorization;

  if (!authorization?.startsWith("Bearer ")) {
    res.status(401).json({
      error: "Authentication required",
    });
    return;
  }

  const token = authorization.slice(7).trim();

  let userId: string;
  let jti: string;
  let exp: number;

  try {
    const decoded = jwt.verify(
      token,
      env.JWT_SECRET,
      {
        algorithms: ["HS256"],
        issuer: "aaram-api",
        audience: "aaram-client",
      }
    );

    ({ sub: userId, jti, exp } = claimsSchema.parse(decoded));
  } catch {
    res.status(401).json({
      error: "Invalid or expired token",
    });
    return;
  }

  try {
    const revoked = await pool.query(
      "SELECT 1 FROM revoked_tokens WHERE jti = $1",
      [jti]
    );

    if (revoked.rows.length > 0) {
      res.status(401).json({
        error: "Invalid or expired token",
      });
      return;
    }

    const result = await pool.query<AuthUser>(
      `SELECT id, full_name, email, role
       FROM users
       WHERE id = $1
         AND is_active = TRUE`,
      [userId]
    );

    const user = result.rows[0];

    if (!user) {
      res.status(401).json({
        error: "Account unavailable",
      });
      return;
    }

    req.user = user;
    req.token = { jti, exp };
    next();
  } catch (error) {
    next(error);
  }
}