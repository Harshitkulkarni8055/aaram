import { setTimeout as sleep } from "node:timers/promises";
import { pool } from "./db/pool.js";
import { embedMissingNotes } from "./rag/embed.js";
import { processJobs } from "./rag/jobs.js";
import { isAiSetUp } from "./rag/provider.js";

const POLL_MS = 5_000;

const stop = new AbortController();
process.once("SIGINT", () => stop.abort());
process.once("SIGTERM", () => stop.abort());

/** Runs a task until stopped. An error is logged and tried again later. */
async function repeat(name: string, task: () => Promise<number>, errorWaitMs: number) {
  while (!stop.signal.aborted) {
    let wait = POLL_MS;
    try {
      const count = await task();
      if (count > 0) {
        console.log(`${name}: ${count}`);
        wait = 0;
      }
    } catch (error) {
      console.error(`${name}: ${(error as Error).message}`);
      wait = errorWaitMs;
    }
    await sleep(wait, undefined, { signal: stop.signal }).catch(() => {});
  }
}

if (isAiSetUp()) {
  console.log("Worker started. Press Ctrl+C to stop.");
  // Separate loops, so a problem with one never holds up the other.
  await Promise.all([
    repeat("Notes read for facts", () => processJobs(), POLL_MS),
    repeat("Notes made searchable by meaning", embedMissingNotes, 60_000),
  ]);
} else {
  // Stop here: running would use up every note's attempts.
  console.error("The AI is not set up: fill in AI_URL, AI_MODEL and AI_KEY in .env");
  process.exitCode = 1;
}
await pool.end();
