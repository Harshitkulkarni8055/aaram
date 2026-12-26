
import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
    JWT_SECRET: z.string().min(32),
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),

  PORT: z.coerce.number().int().min(1).max(65535).default(3000),

  // Number of reverse proxies in front of the server; 0 ignores X-Forwarded-For.
  TRUST_PROXY: z.coerce.number().int().min(0).max(10).default(0),

  // Comma-separated browser origins, e.g. https://app.example.com
  CORS_ORIGINS: z
    .string()
    .default("")
    .transform((value) =>
      value
        .split(",")
        .map((origin) => origin.trim())
        .filter(Boolean)
    )
    .refine(
      (origins) =>
        origins.every(
          (origin) =>
            URL.canParse(origin) && new URL(origin).origin === origin
        ),
      "Use exact origins without a path or trailing slash"
    ),

  DB_HOST: z.string().min(1),
  DB_PORT: z.coerce.number().int().min(1).max(65535).default(5432),
  DB_NAME: z.string().min(1),
  DB_USER: z.string().min(1),
  DB_PASSWORD: z.string().min(1),

  // Where a first contact's phone can reach this server, for the link in the email.
  PUBLIC_URL: z
    .string()
    .default("")
    .transform((url) => url || "http://localhost:3000")
    .pipe(z.url({ protocol: /^https?$/ }))
    .transform((url) => url.replace(/\/+$/, "")),
  MAIL_USER: z.string().default(""),
  MAIL_APP_PASSWORD: z.string().default(""),
});

const result = envSchema.safeParse(process.env);

if (!result.success) {
  console.error(
    "Invalid environment configuration:",
    result.error.flatten().fieldErrors
  );

  process.exit(1);
}

export const env = result.data;
