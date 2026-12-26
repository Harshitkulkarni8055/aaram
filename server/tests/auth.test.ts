import { randomUUID } from "node:crypto";
import { afterAll, afterEach, describe, expect, it, vi } from "vitest";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import request from "supertest";
import { app } from "../src/app.js";
import { env } from "../src/config/env.js";
import { pool } from "../src/db/pool.js";
import { login } from "./helpers.js";

// These tests only read the seeded demo data (npm run seed).
const ANJALI_ID = "00000000-0000-4000-8000-000000000002";
const INACTIVE_ID = "00000000-0000-4000-8000-000000000005";
const PASSWORD = "AaramDemo@123";

const me = (token: string) =>
  request(app)
    .get("/api/v1/auth/me")
    .set("Authorization", `Bearer ${token}`);

const sign = (
  options: jwt.SignOptions = {},
  secret: string = env.JWT_SECRET
) =>
  jwt.sign({}, secret, {
    subject: ANJALI_ID,
    algorithm: "HS256",
    expiresIn: "8h",
    issuer: "aaram-api",
    audience: "aaram-client",
    jwtid: randomUUID(),
    ...options,
  });

afterEach(() => {
  vi.restoreAllMocks();
});

afterAll(async () => {
  await pool.end();
});

describe("POST /auth/login", () => {
  it("returns an eight-hour token and a profile without the hash", async () => {
    const res = await login("ANJALI@aaram.test", PASSWORD);

    expect(res.status).toBe(200);
    expect(res.headers["cache-control"]).toBe("no-store");
    expect(res.body.user).toEqual({
      id: ANJALI_ID,
      full_name: "Anjali Rao",
      email: "anjali@aaram.test",
      role: "nurse",
    });
    expect(JSON.stringify(res.body)).not.toContain("$2b$");

    const claims = jwt.decode(res.body.token) as jwt.JwtPayload;
    expect(claims.exp! - claims.iat!).toBe(8 * 60 * 60);
    expect((await me(res.body.token)).status).toBe(200);
  });

  it("gives identical responses for wrong password, unknown and inactive accounts", async () => {
    const compare = vi.spyOn(bcrypt, "compare");
    const responses = [
      await login("priya@aaram.test", "wrong"),
      await login("nobody@aaram.test", PASSWORD),
      await login("inactive@aaram.test", PASSWORD),
    ];

    for (const res of responses) {
      expect(res.status).toBe(401);
      expect(res.body).toEqual({ error: "Invalid email or password" });
    }
    // Skipping bcrypt for missing accounts would reveal them by timing.
    expect(compare).toHaveBeenCalledTimes(3);
  });

  it.each([
    ["missing body", undefined],
    ["bad email", { email: "nope", password: "x" }],
    ["non-string password", { email: "a@aaram.test", password: 1 }],
    [
      "password over bcrypt's 72 bytes",
      { email: "a@aaram.test", password: "é".repeat(37) },
    ],
  ])("rejects %s with 400", async (_name, body) => {
    const res = await request(app).post("/api/v1/auth/login").send(body);
    expect(res.status).toBe(400);
  });
});

describe("GET /auth/me", () => {
  it("requires a bearer token", async () => {
    expect((await request(app).get("/api/v1/auth/me")).status).toBe(401);
  });

  it.each([
    ["expired", () => sign({ expiresIn: -10 })],
    ["wrongly signed", () => sign({}, "x".repeat(32))],
    ["wrong-audience", () => sign({ audience: "other" })],
    ["wrong-issuer", () => sign({ issuer: "other" })],
    ["wrong-algorithm", () => sign({ algorithm: "HS512" })],
    ["malformed", () => "not-a-token"],
  ])("rejects a %s token", async (_name, token) => {
    expect((await me(token())).status).toBe(401);
  });

  it("rejects a valid token once the account is inactive", async () => {
    const res = await me(sign({ subject: INACTIVE_ID }));
    expect(res.status).toBe(401);
    expect(res.body).toEqual({ error: "Account unavailable" });
  });
});

describe("POST /auth/logout", () => {
  it("revokes only the token used", async () => {
    const [token, other] = [sign(), sign()];
    const jti = (jwt.decode(token) as jwt.JwtPayload).jti;
    try {
      const res = await request(app)
        .post("/api/v1/auth/logout")
        .set("Authorization", `Bearer ${token}`);
      expect(res.status).toBe(204);

      const after = await me(token);
      expect(after.status).toBe(401);
      expect(after.body).toEqual({ error: "Invalid or expired token" });
      expect((await me(other)).status).toBe(200);
    } finally {
      await pool.query("DELETE FROM revoked_tokens WHERE jti = $1", [jti]);
    }
  });

  it("requires a token", async () => {
    expect((await request(app).post("/api/v1/auth/logout")).status).toBe(401);
  });
});

describe("error handling", () => {
  it("hides internal errors from the client but logs them", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(pool, "query").mockImplementationOnce(() => {
      throw new Error("secret db detail");
    });

    const res = await me(sign());

    expect(res.status).toBe(500);
    expect(res.body).toEqual({ error: "Internal server error" });
    expect(JSON.stringify(log.mock.calls)).toContain("secret db detail");
  });

  it("reports an oversized body as 413", async () => {
    const res = await login("a@aaram.test", "x".repeat(1_100_000));
    expect(res.status).toBe(413);
  });

  it("reports malformed JSON as 400", async () => {
    const res = await request(app)
      .post("/api/v1/auth/login")
      .set("Content-Type", "application/json")
      .send("{bad");
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: "Invalid JSON body" });
  });
});

describe("users schema", () => {
  it("rejects emails that differ only by case", async () => {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await expect(
        client.query(
          `INSERT INTO users (full_name, email, password_hash)
           VALUES ('Duplicate', 'ANJALI@aaram.test', 'x')`
        )
      ).rejects.toMatchObject({ code: "23505" });
    } finally {
      await client.query("ROLLBACK");
      client.release();
    }
  });
});
