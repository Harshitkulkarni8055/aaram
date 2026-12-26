import { afterAll, expect, it } from "vitest";
import { pool } from "../src/db/pool.js";
import {
  clearLoginAttempts,
  consumeLoginAttempt,
} from "../src/middleware/login-rate-limit.js";
import { login, randomIp } from "./helpers.js";

const [sprayIp, otherIp, windowIp] = [randomIp(), randomIp(), randomIp()];

afterAll(async () => {
  await pool.end();
});

it("blocks an account after five failures, even concurrent or with changed case", async () => {
  const statuses = (
    await Promise.all(
      Array.from({ length: 8 }, (_, i) =>
        login(i % 2 ? "rahul@aaram.test" : "RAHUL@aaram.test", "wrong")
      )
    )
  ).map((res) => res.status);

  expect(statuses.filter((s) => s === 401)).toHaveLength(5);
  expect(statuses.filter((s) => s === 429)).toHaveLength(3);

  const blocked = await login("rahul@aaram.test", "AaramDemo@123");
  expect(blocked.status).toBe(429);
  expect(Number(blocked.headers["retry-after"])).toBeGreaterThan(0);

  expect((await login("priya@aaram.test", "AaramDemo@123")).status).toBe(200);
});

it("resets the account count after a successful login", async () => {
  for (let i = 0; i < 4; i++) await login("anjali@aaram.test", "wrong");
  expect((await login("anjali@aaram.test", "AaramDemo@123")).status).toBe(200);
  expect((await login("anjali@aaram.test", "wrong")).status).toBe(401);
  expect((await login("anjali@aaram.test", "wrong")).status).toBe(401);
});

it("limits one IP spraying many accounts, even with successes in between", async () => {
  for (let i = 0; i < 100; i++) {
    expect(await consumeLoginAttempt(sprayIp, `u${i}@x.test`)).toBe(0);
    await clearLoginAttempts(sprayIp, `u${i}@x.test`);
  }
  expect(await consumeLoginAttempt(sprayIp, "new@x.test")).toBeGreaterThan(0);
  expect(await consumeLoginAttempt(otherIp, "new@x.test")).toBe(0);
});

it("stores counts in the database and allows attempts after the window", async () => {
  for (let i = 0; i < 5; i++) await consumeLoginAttempt(windowIp, "a@x.test");
  const wait = await consumeLoginAttempt(windowIp, "a@x.test");
  expect(wait).toBeGreaterThan(890);
  expect(wait).toBeLessThanOrEqual(900);

  const expired = await pool.query(
    `UPDATE login_attempts SET reset_at = NOW()
     WHERE starts_with(key, $1)`,
    [windowIp]
  );
  expect(expired.rowCount).toBe(2);
  expect(await consumeLoginAttempt(windowIp, "a@x.test")).toBe(0);
});
