import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { pool } from "../db/pool.js";
import { env } from "../config/env.js";
import type { AuthUser } from "../types/auth.js";

interface UserRecord extends AuthUser {
  password_hash: string;
  is_active: boolean;
}

// Hash of a discarded random value, compared when no account exists so that
// response time does not reveal which emails are registered.
const DUMMY_HASH =
  "$2b$12$mQwuLyORpH5djqJYc1yN1umYNBcy02RSbjIbwHKWKn44XLxJoCSxe";

export async function login(
  email: string,
  password: string
) {
  const result = await pool.query<UserRecord>(
    `SELECT id, full_name, email, role, password_hash, is_active
     FROM users
     WHERE LOWER(email) = LOWER($1)`,
    [email]
  );

  const user = result.rows[0];

  const validPassword = await bcrypt.compare(
    password,
    user?.password_hash ?? DUMMY_HASH
  );

  if (!user?.is_active || !validPassword) {
    return null;
  }

  const token = jwt.sign(
    {},
    env.JWT_SECRET,
    {
      subject: user.id,
      jwtid: randomUUID(),
      algorithm: "HS256",
      expiresIn: "8h",
      issuer: "aaram-api",
      audience: "aaram-client",
    }
  );

  return {
    token,
    token_type: "Bearer",
    expires_in: 28800,
    user: {
      id: user.id,
      full_name: user.full_name,
      email: user.email,
      role: user.role,
    },
  };
}

export async function logout(jti: string, exp: number): Promise<void> {
  await pool.query(
    `INSERT INTO revoked_tokens (jti, expires_at)
     VALUES ($1, to_timestamp($2))
     ON CONFLICT (jti) DO NOTHING`,
    [jti, exp]
  );
  // Expired tokens are rejected anyway, so their rows are no longer needed.
  await pool.query("DELETE FROM revoked_tokens WHERE expires_at <= NOW()");
}
