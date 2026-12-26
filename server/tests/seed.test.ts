import { readFile } from "node:fs/promises";
import { afterAll, expect, it } from "vitest";
import { pool } from "../src/db/pool.js";

afterAll(async () => {
  await pool.end();
});

it("does not restore an assignment that was ended", async () => {
  const sql = await readFile("seeds/001_demo_data.sql", "utf8");
  const client = await pool.connect();
  const pair = [
    "10000000-0000-4000-8000-000000000005",
    "00000000-0000-4000-8000-000000000004",
  ];
  try {
    await client.query("BEGIN");
    await client.query(
      `UPDATE patient_assignments SET ended_at = NOW()
       WHERE patient_id = $1 AND nurse_id = $2 AND ended_at IS NULL`,
      pair
    );
    await client.query(sql);
    const active = await client.query(
      `SELECT 1 FROM patient_assignments
       WHERE patient_id = $1 AND nurse_id = $2 AND ended_at IS NULL`,
      pair
    );
    expect(active.rowCount).toBe(0);
  } finally {
    await client.query("ROLLBACK");
    client.release();
  }
});
