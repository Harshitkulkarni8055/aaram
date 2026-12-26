import type { ClientBase, PoolClient } from "pg";
import { pool } from "./pool.js";

/** The pool, or a client inside a transaction. */
export type Db = Pick<ClientBase, "query">;

export async function withTransaction<T>(
  work: (db: PoolClient) => Promise<T>
): Promise<T> {
  const client = await pool.connect();
  let broken: Error | undefined;
  // Without a listener, losing the connection between queries ends the process.
  const onError = (error: Error) => {
    broken = error;
  };
  client.on("error", onError);

  try {
    await client.query("BEGIN");
    const result = await work(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK").catch((rollbackError: Error) => {
      broken = rollbackError;
    });
    throw error;
  } finally {
    // A client that failed or could not roll back must not return to the pool.
    client.off("error", onError);
    client.release(broken);
  }
}
