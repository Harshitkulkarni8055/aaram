import { HttpError } from "../errors.js";
import {
  claimJobs,
  completeJob,
  failJob,
  type ClaimedJob,
} from "../services/automation.service.js";
import { extractFacts } from "./extract.js";
import { callModel, type Generate } from "./provider.js";

const AT_ONCE = 4;

async function processJob(job: ClaimedJob, generate: Generate): Promise<void> {
  // Never put note text in a message: it is stored and logged.
  let message = "Could not extract facts";
  try {
    const { candidates, refused } = await extractFacts(job.text, generate).catch((error: Error) => {
      message = error.message;
      throw error;
    });
    // Try again for the missing facts. On the last attempt, keep the good ones.
    if (refused && (job.attempt < job.max_attempts || candidates.length === 0)) {
      message = `${refused} suggested facts failed a check`;
      throw new Error(message);
    }
    message = "Could not store results";
    await completeJob(job, {
      generator: `${process.env.AI_MODEL ?? "unknown"}/facts-1`, // raise when RULES changes
      candidates,
    });
    if (refused) console.error(`Job ${job.job_id}: ${refused} suggested facts dropped`);
  } catch (error) {
    if (error instanceof HttpError) {
      if (error.status === 409) return; // another worker has the job now
      message = error.message;
    }
    console.error(`Job ${job.job_id}: ${message}`);
    // If this fails too, the lease runs out and the job is claimed again.
    await failJob(job, { message }).catch(() => console.error(`Job ${job.job_id}: not released`));
  }
}

/** Claims a few waiting notes and suggests facts from them. Returns how many it claimed. */
export async function processJobs(generate: Generate = callModel): Promise<number> {
  const jobs = await claimJobs(AT_ONCE);
  await Promise.all(jobs.map((job) => processJob(job, generate)));
  return jobs.length;
}
