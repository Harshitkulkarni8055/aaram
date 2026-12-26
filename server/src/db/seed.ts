
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import bcrypt from "bcryptjs";
import { pool } from "./pool.js";
import { env } from "../config/env.js";

async function seed(): Promise<void> {
  if (
    env.NODE_ENV !== "development" ||
    !["aaram_dev", "aaram_test"].includes(env.DB_NAME)
  ) {
    throw new Error(
      "Seeding is restricted to the development and test databases."
    );
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const passwordHash = await bcrypt.hash(
      "AaramDemo@123",
      12
    );

    await client.query(
      `INSERT INTO users
        (id, full_name, email, password_hash, role, is_active)
       VALUES
        ('00000000-0000-4000-8000-000000000001',
         'Demo Administrator', 'admin@aaram.test', $1, 'admin', TRUE),
        ('00000000-0000-4000-8000-000000000002',
         'Anjali Rao', 'anjali@aaram.test', $1, 'nurse', TRUE),
        ('00000000-0000-4000-8000-000000000003',
         'Priya Reddy', 'priya@aaram.test', $1, 'nurse', TRUE),
        ('00000000-0000-4000-8000-000000000004',
         'Rahul Kumar', 'rahul@aaram.test', $1, 'nurse', TRUE),
        ('00000000-0000-4000-8000-000000000005',
         'Inactive Nurse', 'inactive@aaram.test', $1, 'nurse', FALSE)
       ON CONFLICT (id) DO NOTHING`,
      [passwordHash]
    );

    const sql = await readFile(
      resolve("seeds/001_demo_data.sql"),
      "utf8"
    );

    await client.query(sql);
    await client.query("COMMIT");

    console.log("Demo data seeded successfully.");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

seed()
  .catch((error) => {
    console.error("Seeding failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
