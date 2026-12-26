
import { app } from "./app.js";
import { env } from "./config/env.js";
import { pool, checkDatabaseConnection } from "./db/pool.js";

async function startServer(): Promise<void> {
  try {
    await checkDatabaseConnection();

    console.log("PostgreSQL connected successfully");

    const server = app.listen(env.PORT, (error) => {
      // Express 5 reports bind failures here instead of throwing.
      if (error) {
        console.error("Failed to start server:", error);
        process.exit(1);
      }

      console.log(
        `Aaram API running at http://localhost:${env.PORT}`
      );
    });

    const shutdown = () => {
      console.log("Shutting down Aaram API...");

      server.close(async () => {
        await pool.end();
        process.exit(0);
      });
    };

    process.once("SIGINT", shutdown);
    process.once("SIGTERM", shutdown);
  } catch (error) {
    console.error("Failed to start server:", error);
    await pool.end();
    process.exit(1);
  }
}

void startServer();
