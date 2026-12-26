import { execFile } from "node:child_process";
import { randomBytes } from "node:crypto";
import { promisify } from "node:util";
import bcrypt from "bcryptjs";

const run = promisify(execFile);

// Tests need no crash safety, so commits do not wait for the disk.
const pgOptions = (schema: string) =>
  `-c synchronous_commit=off -c search_path=${schema}`;

const DATABASE = "aaram_test";

/**
 * Tests use their own database, and a temporary schema inside it for each run,
 * so development data is never touched and runs do not affect each other.
 */
export default async function setup() {
  // Set before the pool reads it; dotenv keeps values that already exist.
  process.env.DB_NAME = DATABASE;
  const { pool } = await import("../src/db/pool.js");
  const schema = `aaram_test_${randomBytes(6).toString("hex")}`;
  // The queue and migration tests change shared state, so each has its own.
  const schemas = [schema, `${schema}_jobs`, `${schema}_worker`, `${schema}_db`];
  const drop = async () => {
    for (const name of schemas) {
      await pool.query(`DROP SCHEMA IF EXISTS ${name} CASCADE`);
    }
    await pool.end();
  };

  try {
    await pool.query("SELECT 1");
  } catch (error) {
    await pool.end();
    if ((error as { code?: string }).code === "3D000") {
      throw new Error(
        `Tests need their own database. As the postgres user, run: ` +
          `CREATE DATABASE ${DATABASE} OWNER ${process.env.DB_USER};`
      );
    }
    throw error;
  }

  try {
    // Real hashes cost over half a second each to check.
    const cheapHash = await bcrypt.hash("AaramDemo@123", 4);
    await Promise.all(
      schemas.map(async (name) => {
        await pool.query(`CREATE SCHEMA ${name}`);
        for (const script of ["migrate", "seed"]) {
          await run(
            process.execPath,
            ["--import", "tsx", `src/db/${script}.ts`],
            {
              env: {
                ...process.env,
                NODE_ENV: "development",
                PGOPTIONS: pgOptions(name),
              },
            }
          );
        }
        await pool.query(`UPDATE ${name}.users SET password_hash = $1`, [
          cheapHash,
        ]);
      })
    );
  } catch (error) {
    await drop();
    throw error;
  }

  // pg reads PGOPTIONS, so every test worker uses this schema.
  process.env.PGOPTIONS = pgOptions(schema);
  return drop;
}
