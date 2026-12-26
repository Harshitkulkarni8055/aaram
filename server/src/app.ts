
import { STATUS_CODES } from "node:http";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import { env } from "./config/env.js";
import { checkDatabaseConnection } from "./db/pool.js";
import { HttpError } from "./errors.js";
import { authRouter } from "./routes/auth.routes.js";
import { nurseRouter } from "./routes/nurse.routes.js";
import { patientRouter } from "./routes/patient.routes.js";
import { visitorCheckRouter } from "./routes/visitor-check.routes.js";

export const app = express();

app.disable("x-powered-by");
app.set("trust proxy", env.TRUST_PROXY);

app.use(helmet());

if (env.CORS_ORIGINS.length > 0) {
  app.use(cors({ origin: env.CORS_ORIGINS, exposedHeaders: ["Retry-After"] }));
} else if (env.NODE_ENV === "development") {
  app.use(cors({ exposedHeaders: ["Retry-After"] }));
}

app.use(express.json({ limit: "1mb" }));

app.get("/", (_req, res) => {
  res.json({
    name: "Aaram API",
    version: "1.0.0",
    status: "running",
  });
});

app.get("/api/v1/health", async (_req, res) => {
  try {
    await checkDatabaseConnection();

    res.status(200).json({
      status: "healthy",
      database: "connected",
      timestamp: new Date().toISOString(),
    });
  } catch {
    res.status(503).json({
      status: "unhealthy",
      database: "disconnected",
    });
  }
});

app.use("/api/v1/auth", authRouter);
app.use("/api/v1/patients", patientRouter);
app.use("/api/v1/nurses", nurseRouter);
app.use("/visitor-check", visitorCheckRouter);

app.use((_req, res) => {
  res.status(404).json({
    error: "Route not found",
  });
});

app.use(
  (
    error: unknown,
    _req: express.Request,
    res: express.Response,
    next: express.NextFunction
  ) => {
    if (res.headersSent) {
      next(error);
      return;
    }

    if (error instanceof HttpError) {
      res.status(error.status).json({
        error: error.message,
        ...(error.details && { details: error.details }),
      });
      return;
    }

    if (
      error instanceof SyntaxError &&
      "status" in error &&
      error.status === 400
    ) {
      res.status(400).json({
        error: "Invalid JSON body",
      });
      return;
    }

    // Client errors raised by Express itself, e.g. 413 or a malformed URL.
    if (
      error instanceof Error &&
      "status" in error &&
      typeof error.status === "number" &&
      error.status >= 400 &&
      error.status < 500
    ) {
      res.status(error.status).json({
        error: STATUS_CODES[error.status] ?? "Bad request",
      });
      return;
    }

    // Stack only: pg errors also carry row values in their other fields.
    console.error(
      "Request failed:",
      error instanceof Error ? error.stack : "non-Error value thrown"
    );

    res.status(500).json({
      error: "Internal server error",
    });
  }
);