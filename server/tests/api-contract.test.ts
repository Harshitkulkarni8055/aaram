import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { app } from "../src/app.js";
import { pool } from "../src/db/pool.js";
import {
  NURSE,
  api,
  newNote,
  newPatient,
  tokenFor,
  type Api,
} from "./helpers.js";

let adminToken: string;
let admin: Api;
let priya: Api;
let pid: string;
let path: string;

beforeAll(async () => {
  adminToken = await tokenFor("admin");
  admin = api(adminToken);
  priya = api(await tokenFor("priya"));
  pid = await newPatient(admin, NURSE.priya, NURSE.rahul);
  path = `/patients/${pid}`;
});

afterAll(async () => {
  await pool.end();
});

describe("names beside user IDs", () => {
  it("names the editor of a revision", async () => {
    const id = await newNote(priya, pid);
    const made = await priya.post(`${path}/observations/${id}/revisions`, {
      revised_text: "Prefers coffee.",
    });
    expect(made.body.revision.edited_by_name).toBe("Priya Reddy");
    const read = await priya.get(`${path}/observations/${id}`);
    expect(read.body.observation.revisions[0].edited_by_name).toBe(
      "Priya Reddy"
    );
  });

  it("names both nurses of a handover", async () => {
    const res = await priya.post(`${path}/handovers`, {
      incoming_nurse_id: NURSE.rahul,
      period_start: "2026-01-01T08:00:00Z",
      period_end: "2026-01-01T20:00:00Z",
      summary: "Quiet.",
      source_observation_ids: [],
    });
    expect(res.body.handover).toMatchObject({
      outgoing_nurse_name: "Priya Reddy",
      incoming_nurse_name: "Rahul Kumar",
    });
  });

  it("names who confirmed a fact and who recorded a visitor", async () => {
    const id = await newNote(priya, pid);
    const { rows } = await pool.query(
      `INSERT INTO card_fields
         (patient_id, source_observation_id, field_type, field_key, field_value)
       VALUES ($1, $2, 'preference', 'drink', 'Tea') RETURNING id`,
      [pid, id]
    );
    const card = await priya.post(`${path}/card-fields/${rows[0].id}/confirm`);
    expect(card.body.card_field.confirmed_by_name).toBe("Priya Reddy");
    const visitor = await priya.post(`${path}/visitors`, { full_name: "Mary" });
    expect(visitor.body.visitor.recorded_by_name).toBe("Priya Reddy");
  });

  it("uses one assignment shape everywhere", async () => {
    const made = await admin.post(`${path}/assignments`, {
      nurse_id: NURSE.anjali,
    });
    const list = await admin.get(`${path}/assignments`);
    const { assignment } = made.body;
    expect(assignment.nurse_name).toBe("Anjali Rao");
    expect(list.body.assignments).toContainEqual(assignment);
    const ended = await admin.post(
      `${path}/assignments/${assignment.id}/end`
    );
    expect(Object.keys(ended.body.assignment)).toEqual(Object.keys(assignment));
  });
});

it("shows the processing status of the current note version", async () => {
  const body = { capture_type: "text", raw_transcript: "Sleeps well." };
  const made = await priya.post(`${path}/observations`, body);
  expect(made.body.observation.processing_status).toBe("pending");
  const { id } = made.body.observation;
  await pool.query(
    `UPDATE processing_jobs SET status = 'failed' WHERE observation_id = $1`,
    [id]
  );
  const status = async () =>
    (await priya.get(`${path}/observations/${id}`)).body.observation
      .processing_status;
  expect(await status()).toBe("failed");
  await priya.post(`${path}/observations/${id}/revisions`, {
    revised_text: "Sleeps poorly.",
  });
  expect(await status()).toBe("pending");
});

describe("published documents", () => {
  const isRouted = async (method: string, url: string) => {
    const res = await request(app)
      [method.toLowerCase() as "get" | "post" | "patch"](url)
      .set("Authorization", `Bearer ${adminToken}`);
    return res.body.error !== "Route not found";
  };

  const documented = () => {
    const operations: string[] = [];
    let current = "";
    for (const line of readFileSync("docs/openapi.yaml", "utf8").split(/\r?\n/)) {
      if (/^\S/.test(line)) current = "";
      current = /^  (\/\S*):$/.exec(line)?.[1] ?? current;
      const method = /^    (get|post|patch|put|delete):$/.exec(line)?.[1];
      if (current && method) operations.push(`${method.toUpperCase()} ${current}`);
    }
    return operations.sort();
  };

  it("describe only routes that exist", async () => {
    const operations = documented();
    expect(operations.length).toBeGreaterThan(20);
    for (const operation of operations) {
      // Logging out would revoke the token the other checks use.
      if (operation === "POST /auth/logout") continue;
      const [method, route] = operation.split(" ") as [string, string];
      const url = `/api/v1${route.replace(/\{\w+\}/g, () => randomUUID())}`;
      expect(await isRouted(method, url), operation).toBe(true);
    }
  });

  it("list the same operations in OpenAPI and Postman", () => {
    interface Item {
      item?: Item[];
      request?: { method: string; url: { path: string[] } };
    }
    const flatten = (items: Item[]): string[] =>
      items.flatMap((entry) =>
        entry.item
          ? flatten(entry.item)
          : `${entry.request!.method} /${entry.request!.url.path
              .join("/")
              .replace(/\{\{(\w+)\}\}/g, "{$1}")}`
      );
    const collection = JSON.parse(
      readFileSync("docs/Aaram.postman_collection.json", "utf8")
    );
    expect([...new Set(flatten(collection.item))].sort()).toEqual(documented());
  });
});
