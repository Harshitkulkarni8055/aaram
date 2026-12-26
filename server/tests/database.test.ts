import { execFile } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { afterAll, afterEach, beforeEach, expect, it, vi } from "vitest";
import request from "supertest";
import { app } from "../src/app.js";
import { pool } from "../src/db/pool.js";

// Set before the first query, which is when pg reads it.
process.env.PGOPTIONS += "_db";

const TABLES = [
  "users",
  "patients",
  "patient_assignments",
  "observations",
  "observation_revisions",
  "card_fields",
  "processing_jobs",
  "handovers",
  "handover_sources",
  "visitors",
  "schema_migrations",
];
const tsx = pathToFileURL(resolve("node_modules/tsx/dist/loader.mjs")).href;
let dir: string;

/** Runs a database script from a copy of the project's SQL files. */
const run = (script: "migrate" | "seed", vars: Record<string, string> = {}) =>
  new Promise<{ code: number; output: string }>((done) => {
    execFile(
      process.execPath,
      ["--import", tsx, resolve(`src/db/${script}.ts`)],
      { cwd: dir, env: { ...process.env, NODE_ENV: "development", ...vars } },
      (error, stdout, stderr) =>
        done({ code: error ? 1 : 0, output: stdout + stderr })
    );
  });

const snapshot = async () =>
  Object.fromEntries(
    await Promise.all(
      TABLES.map(async (table) => [
        table,
        (await pool.query(`SELECT * FROM ${table} ORDER BY 1, 2`)).rows,
      ])
    )
  );

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "aaram-"));
  cpSync("migrations", join(dir, "migrations"), { recursive: true });
  cpSync("seeds", join(dir, "seeds"), { recursive: true });
});

afterEach(() => {
  vi.restoreAllMocks();
  rmSync(dir, { recursive: true });
});

afterAll(async () => {
  await pool.end();
});

it("uses the test database and reports it healthy", async () => {
  const { rows } = await pool.query("SELECT current_database() AS name");
  expect(rows[0].name).toBe("aaram_test");
  const res = await request(app).get("/api/v1/health");
  expect(res.status).toBe(200);
  expect(res.body.database).toBe("connected");
});

it("reports an unreachable database without details", async () => {
  vi.spyOn(pool, "query").mockImplementationOnce(() => {
    throw new Error("connect ECONNREFUSED 10.0.0.5:5432");
  });
  const res = await request(app).get("/api/v1/health");
  expect(res.status).toBe(503);
  expect(res.body).toEqual({ status: "unhealthy", database: "disconnected" });
});

it("changes nothing when migrations and seeds run again", async () => {
  const before = await snapshot();
  const migrated = await run("migrate");
  expect(migrated.code).toBe(0);
  expect(migrated.output).not.toContain("Applying");
  expect((await run("seed")).code).toBe(0);
  expect(await snapshot()).toEqual(before);
});

it("accepts applied migrations whose line endings were converted", async () => {
  for (const [name, newline] of [
    ["001_initial_schema.sql", "\n"],
    ["002_users_email_case_insensitive.sql", "\r\n"],
  ] as const) {
    const file = join(dir, "migrations", name);
    const sql = readFileSync(file, "utf8").replace(/\r?\n/g, newline);
    writeFileSync(file, sql);
  }
  expect((await run("migrate")).code).toBe(0);
});

it("refuses an applied migration that was edited", async () => {
  const file = join(dir, "migrations", "003_auth_state.sql");
  writeFileSync(file, `${readFileSync(file, "utf8")}\nSELECT 1;`);
  const result = await run("migrate");
  expect(result.code).toBe(1);
  expect(result.output).toContain("Applied migration was modified");
});

it("leaves a migration waiting until its extension is enabled", async () => {
  writeFileSync(
    join(dir, "migrations", "998_waiting.sql"),
    "-- requires extension: no_such_extension\nSELECT missing_column;"
  );
  const result = await run("migrate");
  expect(result.code).toBe(0);
  expect(result.output).toContain("Waiting: 998_waiting.sql");
  const { rowCount } = await pool.query(
    "SELECT 1 FROM schema_migrations WHERE filename = '998_waiting.sql'"
  );
  expect(rowCount).toBe(0);
});

it("leaves nothing behind when a migration fails", async () => {
  writeFileSync(
    join(dir, "migrations", "999_broken.sql"),
    "CREATE TABLE half_done (id INT);\nSELECT missing_column;"
  );
  expect((await run("migrate")).code).toBe(1);
  const { rows } = await pool.query(
    `SELECT to_regclass('half_done') AS made,
            (SELECT COUNT(*)::int FROM schema_migrations
             WHERE filename = '999_broken.sql') AS recorded`
  );
  expect(rows[0]).toEqual({ made: null, recorded: 0 });
});

it.each([
  { NODE_ENV: "production" },
  { DB_NAME: "aaram_production" },
] as Record<string, string>[])("refuses to seed with %j", async (vars) => {
  const result = await run("seed", vars);
  expect(result.code).toBe(1);
  expect(result.output).toContain("Seeding is restricted");
});
