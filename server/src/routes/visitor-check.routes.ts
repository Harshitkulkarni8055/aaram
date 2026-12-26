import express, { Router, type Response } from "express";
import { answerCheck, firstName, openCheck } from "../services/visitor-check.service.js";

/** The page behind the link in the email. Public: the random link is the only key. */
export const visitorCheckRouter = Router();

const escape = (text: string) =>
  text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const page = (title: string, body: string) => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<style>
body { margin: 0 auto; max-width: 32rem; padding: 2rem 1rem; font: 1.125rem/1.5 system-ui, sans-serif; color: #1f1a17; background: #fff; }
h1 { font-size: 1.75rem; line-height: 1.2; }
dt { color: #5c534d; } dd { margin: 0 0 1rem; font-weight: 600; overflow-wrap: anywhere; }
button { display: block; width: 100%; min-height: 3.5rem; margin-top: 1rem; border: 2px solid #1f1a17; border-radius: .75rem; font: inherit; font-weight: 600; color: #1f1a17; background: #fff; }
</style>
</head>
<body><main><h1>${title}</h1>${body}</main></body>
</html>`;

const closed = (res: Response) =>
  res
    .status(410)
    .send(page("This link no longer works", "<p>It was already used, replaced or is over 24 hours old. Please call the care home.</p>"));

visitorCheckRouter.use((_req, res, next) => {
  // Replaces the API's policy, which would send this form to https on a home network.
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'"
  );
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Robots-Tag", "noindex");
  next();
});

// Changes nothing: email scanners open links by themselves.
visitorCheckRouter.get("/:token", async (req, res) => {
  const check = await openCheck(req.params.token);
  if (!check) return void closed(res);
  const patient = escape(firstName(check.patient_name));
  res.send(
    page(
      "Do you know this visitor?",
      `<p>Someone new wants to visit ${patient}.</p>
<dl><dt>Name</dt><dd>${escape(check.visitor_name)}</dd>
${check.relationship ? `<dt>They say they are</dt><dd>${escape(check.relationship)}</dd>` : ""}</dl>
<form method="post">
<button name="answer" value="yes">Yes, I know them</button>
<button name="answer" value="no">No, I do not know them</button>
</form>
<p>If you are not sure, answer No or call the care home.</p>`
    )
  );
});

visitorCheckRouter.post(
  "/:token",
  express.urlencoded({ extended: false, limit: "1kb" }),
  async (req, res) => {
    const answer: unknown = req.body?.answer;
    if (answer !== "yes" && answer !== "no") {
      res.status(400).send(page("Please choose Yes or No", "<p>Go back and tap one of the two buttons.</p>"));
      return;
    }
    if (!(await answerCheck(req.params.token as string, answer === "yes"))) {
      return void closed(res);
    }
    res.send(page("Thank you", "<p>The care home can see your answer now. You can close this page.</p>"));
  }
);
