
import { readdir, readFile } from "node:fs/promises";
import { resolve, join } from "node:path";
import { createHash } from "node:crypto";
import { pool } from "./pool.js";

const sha256 = (text: string) =>
  createHash("sha256").update(text).digest("hex");

async function migrate(): Promise<void> {
  const client = await pool.connect();

  try {
    await client.query(
      "SELECT pg_advisory_lock(728391)"
    );

    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        id SERIAL PRIMARY KEY,
        filename TEXT NOT NULL UNIQUE,
        checksum TEXT NOT NULL,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    const migrationsDir = resolve(
      process.cwd(),
      "migrations"
    );

    let waiting = 0;
    const files = (await readdir(migrationsDir))
      .filter((file) => file.endsWith(".sql"))
      .sort();

    for (const filename of files) {
      const sql = await readFile(
        join(migrationsDir, filename),
        "utf8"
      );

      // Git may convert line endings, so either form of a file is the same.
      const unix = sql.replaceAll("\r\n", "\n");
      const checksum = sha256(unix);
      const accepted = [
        checksum,
        sha256(unix.replaceAll("\n", "\r\n")),
        sha256(sql),
      ];

      const existing = await client.query(
        `SELECT checksum
         FROM schema_migrations
         WHERE filename = $1`,
        [filename]
      );

      if (existing.rows.length > 0) {
        if (!accepted.includes(existing.rows[0].checksum)) {
          throw new Error(
            `Applied migration was modified: ${filename}`
          );
        }

        console.log(`Skipped: ${filename}`);
        continue;
      }

      const extension = /^-- requires extension: (\w+)$/m.exec(unix)?.[1];
      if (extension) {
        const enabled = await client.query(
          "SELECT 1 FROM pg_extension WHERE extname = $1",
          [extension]
        );
        if (enabled.rowCount === 0) {
          console.log(
            `Waiting: ${filename} needs the ${extension} extension. ` +
              `As a superuser, run in this database: CREATE EXTENSION ${extension};`
          );
          waiting += 1;
          continue;
        }
      }

      console.log(`Applying: ${filename}`);

      await client.query("BEGIN");

      try {
        await client.query(sql);

        await client.query(
          `INSERT INTO schema_migrations
           (filename, checksum)
           VALUES ($1, $2)`,
          [filename, checksum]
        );

        await client.query("COMMIT");

        console.log(`Applied: ${filename}`);
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      }
    }

    console.log(
      waiting
        ? `Migrations completed; ${waiting} waiting for an extension.`
        : "All migrations completed successfully."
    );
  } finally {
    try {
      await client.query(
        "SELECT pg_advisory_unlock(728391)"
      );
    } finally {
      client.release();
    }
  }
}

migrate()
  .catch((error) => {
    console.error("Migration failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
