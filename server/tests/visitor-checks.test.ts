import request from "supertest";
import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { app } from "../src/app.js";
import { pool } from "../src/db/pool.js";
import { sendMail } from "../src/mailer.js";
import { NURSE, api, auditActions, newPatient, tokenFor, type Api } from "./helpers.js";

vi.mock("../src/mailer.js", () => ({ sendMail: vi.fn() }));
const mail = vi.mocked(sendMail);

const CONTACT = {
  full_name: "Suresh Devi",
  relationship: "Son",
  email: "suresh@example.com",
  phone: "+91 98765 43210",
};

let admin: Api;
let priya: Api;
let pid: string;

beforeAll(async () => {
  admin = api(await tokenFor("admin"));
  priya = api(await tokenFor("priya"));
});
beforeEach(async () => {
  mail.mockReset().mockResolvedValue();
  pid = await newPatient(admin, NURSE.priya);
  expect((await admin.put(`/patients/${pid}/contact`, CONTACT)).status).toBe(200);
});
afterAll(async () => {
  await pool.end();
});

const add = async (full_name = "Ravi Kumar") =>
  (await priya.post(`/patients/${pid}/visitors`, { full_name, relationship: "Nephew" })).body.visitor;
const read = async () => (await priya.get(`/patients/${pid}/visitors`)).body.visitors[0];
const link = (call = 0) => /\/visitor-check\/[\w-]+/.exec(mail.mock.calls[call]![2])![0];
const answer = (path: string, value: string) => request(app).post(path).type("form").send({ answer: value });

it("lets a nurse read the first contact, but only an administrator change it", async () => {
  expect((await priya.get(`/patients/${pid}/contact`)).body.contact).toMatchObject(CONTACT);
  expect((await priya.put(`/patients/${pid}/contact`, CONTACT)).status).toBe(403);
  for (const bad of [{ email: "x" }, { phone: "call me" }, { full_name: " " }]) {
    expect((await admin.put(`/patients/${pid}/contact`, { ...CONTACT, ...bad })).status).toBe(400);
  }
  const other = await newPatient(admin);
  expect((await priya.get(`/patients/${other}/contact`)).status).toBe(404);
  expect((await admin.get(`/patients/${other}/contact`)).body.contact).toBeNull();
});

it("emails the contact, and approves only when they press the button", async () => {
  const visitor = await add();
  expect(visitor).toMatchObject({ check_status: "waiting", check_contact_name: "Suresh Devi" });
  expect(visitor.check_email_sent_at).not.toBeNull();
  expect(JSON.stringify(visitor)).not.toContain("token");
  const [to, , text] = mail.mock.calls[0]!;
  expect(to).toBe(CONTACT.email);
  expect(text).toContain("Ravi Kumar");
  expect(text).not.toContain("Test Patient"); // the first name only

  const page = await request(app).get(link());
  expect(page.status).toBe(200);
  expect(page.headers["content-security-policy"]).not.toContain("upgrade-insecure-requests");
  expect((await read()).check_status).toBe("waiting");

  expect((await answer(link(), "maybe")).status).toBe(400);
  expect((await answer(link(), "yes")).status).toBe(200);
  expect(await read()).toMatchObject({ check_status: "approved", check_method: "email", checked_by_name: null });
  expect((await answer(link(), "no")).status).toBe(410);
  expect((await read()).check_status).toBe("approved");
  expect(await auditActions(visitor.id)).toEqual(["visitor.created", "visitor.approved"]);
});

it("accepts one of two answers sent at once", async () => {
  await add();
  const both = await Promise.all([answer(link(), "yes"), answer(link(), "no")]);
  expect(both.map((r) => r.status).sort()).toEqual([200, 410]);
});

it("refuses expired and unknown links", async () => {
  const visitor = await add();
  await pool.query("UPDATE visitors SET check_expires_at = NOW() WHERE id = $1", [visitor.id]);
  expect((await request(app).get(link())).status).toBe(410);
  expect((await answer(link(), "yes")).status).toBe(410);
  expect((await request(app).get("/visitor-check/guess")).status).toBe(410);
  expect((await read()).check_status).toBe("waiting");
});

it("keeps the visitor when the email fails, and replaces the link on resend", async () => {
  mail.mockRejectedValueOnce(new Error("down"));
  const visitor = await add();
  expect(visitor).toMatchObject({ check_status: "waiting", check_email_sent_at: null });
  const path = `/patients/${pid}/visitors/${visitor.id}/check-email`;
  const again = await priya.post(path);
  expect(again.body.visitor.check_email_sent_at).not.toBeNull();
  expect((await priya.post(path)).status).toBe(409); // just sent
  expect((await answer(link(0), "yes")).status).toBe(410);
  expect((await answer(link(1), "no")).status).toBe(200);
  expect((await read()).check_status).toBe("refused");
});

it("records an answer given by phone with the nurse's name", async () => {
  const visitor = await add();
  const path = `/patients/${pid}/visitors/${visitor.id}/check-phone`;
  expect((await priya.post(path, {})).status).toBe(400);
  const res = await priya.post(path, { known: true });
  expect(res.body.visitor).toMatchObject({ check_status: "approved", check_method: "phone", checked_by_name: "Priya Reddy" });
  expect((await priya.post(path, { known: false })).status).toBe(409);
  expect((await answer(link(), "no")).status).toBe(410);
});

it("stops old links when the contact changes", async () => {
  await add();
  await admin.put(`/patients/${pid}/contact`, { ...CONTACT, email: "new@example.com" });
  expect((await answer(link(), "yes")).status).toBe(410);
  expect(await read()).toMatchObject({ check_status: "waiting", check_email_sent_at: null });
});

it("sends nothing without a first contact, and keeps patients apart", async () => {
  const visitor = await add();
  const other = await newPatient(admin, NURSE.priya);
  const made = await priya.post(`/patients/${other}/visitors`, { full_name: "Mary" });
  expect(made.body.visitor.check_status).toBe("not_checked");
  expect(mail).toHaveBeenCalledTimes(1);
  const base = `/patients/${other}/visitors`;
  expect((await priya.post(`${base}/${made.body.visitor.id}/check-email`)).status).toBe(409);
  expect((await priya.post(`${base}/${visitor.id}/check-phone`, { known: true })).status).toBe(404);
});

it("shows a visitor's name as text, never as HTML", async () => {
  await add('<img src=x onerror="alert(1)">');
  const page = await request(app).get(link());
  expect(page.text).not.toContain("<img");
  expect(page.text).toContain("&#60;img");
});
