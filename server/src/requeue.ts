import { pool } from "./db/pool.js";
import { requeueFailedJobs } from "./services/automation.service.js";

// Run by hand after an AI outage. It also retries notes that can never succeed.
try {
  console.log(`Notes queued again: ${await requeueFailedJobs()}`);
} catch (error) {
  console.error("Could not queue notes again:", (error as Error).message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
