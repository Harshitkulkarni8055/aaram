
import pg from "pg";
import { env } from "../config/env.js";

const { Pool } = pg;

export const pool = new Pool({
  host: env.DB_HOST,
  port: env.DB_PORT,
  database: env.DB_NAME,
  user: env.DB_USER,
  password: env.DB_PASSWORD,

  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
});

pool.on("error", (error) => {
  // The error object also carries the client and its connection details.
  console.error("Unexpected database pool error:", error.message);
});

export async function checkDatabaseConnection(): Promise<void> {
  await pool.query("SELECT 1");
}
