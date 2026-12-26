import { afterEach, expect, it, vi } from "vitest";
import request from "supertest";

async function loadApp(vars: Record<string, string>) {
  vi.resetModules();
  for (const [key, value] of Object.entries(vars)) vi.stubEnv(key, value);
  return (await import("../src/app.js")).app;
}

const allowedOrigin = async (
  app: Awaited<ReturnType<typeof loadApp>>,
  origin: string
) =>
  (await request(app).get("/").set("Origin", origin)).headers[
    "access-control-allow-origin"
  ];

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

it("allows only configured origins in production", async () => {
  const app = await loadApp({
    NODE_ENV: "production",
    CORS_ORIGINS: "https://app.aaram.test, https://admin.aaram.test",
  });
  expect(await allowedOrigin(app, "https://admin.aaram.test")).toBe(
    "https://admin.aaram.test"
  );
  expect(await allowedOrigin(app, "https://evil.test")).toBeUndefined();
});

it("lets browsers read how long a blocked login must wait", async () => {
  const app = await loadApp({
    NODE_ENV: "production",
    CORS_ORIGINS: "https://app.aaram.test",
  });
  const res = await request(app).get("/").set("Origin", "https://app.aaram.test");
  expect(res.headers["access-control-expose-headers"]).toBe("Retry-After");
});

it("allows no cross-origin access in production by default", async () => {
  const app = await loadApp({ NODE_ENV: "production", CORS_ORIGINS: "" });
  expect(await allowedOrigin(app, "https://evil.test")).toBeUndefined();
});

it("keeps development open when no origins are configured", async () => {
  const app = await loadApp({ NODE_ENV: "development", CORS_ORIGINS: "" });
  expect(await allowedOrigin(app, "http://localhost:5173")).toBe("*");
});

it("refuses to start with an origin that could never match", async () => {
  const exit = vi.spyOn(process, "exit").mockImplementation(() => {
    throw new Error("exited");
  });
  vi.spyOn(console, "error").mockImplementation(() => {});
  await expect(
    loadApp({ CORS_ORIGINS: "https://app.aaram.test/" })
  ).rejects.toThrow("exited");
  expect(exit).toHaveBeenCalledWith(1);
});

it.each([
  ["0", "spoofed header ignored", false],
  ["1", "proxy's client address used", true],
])("TRUST_PROXY=%s: %s", async (hops, _name, trusted) => {
  const app = await loadApp({ TRUST_PROXY: hops });
  let ip: string | undefined;
  const probe = (await import("express")).default();
  probe.set("trust proxy", app.get("trust proxy"));
  probe.get("/", (req, res) => {
    ip = req.ip;
    res.end();
  });
  await request(probe).get("/").set("X-Forwarded-For", "203.0.113.9");
  expect(ip === "203.0.113.9").toBe(trusted);
});
