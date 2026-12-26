import { z } from "zod";
import { HttpError } from "./errors.js";

const MINUTE_MS = 60 * 1000;

export function parse<T extends z.ZodType>(
  schema: T,
  value: unknown
): z.output<T> {
  const result = schema.safeParse(value);

  if (!result.success) {
    const fields = new Set(
      result.error.issues.map((issue) => issue.path.join(".") || "body")
    );
    throw new HttpError(400, `Invalid ${[...fields].join(", ")}`);
  }

  return result.data;
}

export const id = z.uuid().toLowerCase();

export const text = (max: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(max)
    // PostgreSQL cannot store NUL or half of a surrogate pair.
    .refine((value) => !/\0|\p{Surrogate}/u.test(value));

export const language = z
  .string()
  .regex(/^[a-z]{2,3}(-[A-Za-z0-9]{2,8})?$/);

/** A storage key, never a URL or a path that could escape its folder. */
export const mediaRef = z
  .string()
  .max(500)
  .regex(/^[A-Za-z0-9_-]+([./][A-Za-z0-9_-]+)*$/);

/** A timestamp since 1970, allowing some time ahead for clock differences. */
export const timestamp = (maxMinutesAhead = 5) =>
  z.iso
    .datetime({ offset: true })
    .refine((value) => {
      const time = Date.parse(value);
      return time > 0 && time <= Date.now() + maxMinutesAhead * MINUTE_MS;
    })
    // PostgreSQL refuses some offsets that ISO 8601 allows.
    .transform((value) => new Date(value).toISOString());

export const pageSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).max(1_000_000).default(0),
});

export type Page = z.output<typeof pageSchema>;

export const handoverFields = {
  incoming_nurse_id: id.optional(),
  period_start: timestamp(),
  // A draft may be prepared before the shift ends.
  period_end: timestamp(24 * 60),
  summary: text(20_000),
  source_observation_ids: z.array(id).max(500),
};

export const periodInOrder = (input: {
  period_start: string;
  period_end: string;
}) => Date.parse(input.period_end) >= Date.parse(input.period_start);

const periodSchema = z
  .object({
    period_start: handoverFields.period_start,
    period_end: handoverFields.period_end,
  })
  .refine(periodInOrder, { path: ["period_end"] });

/** From period_start up to, but not including, period_end. */
export type Period = z.output<typeof periodSchema>;

export const parsePeriod = (period: Period) => parse(periodSchema, period);

export const patientParams = z.object({ patientId: id });
