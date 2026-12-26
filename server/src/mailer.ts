import nodemailer from "nodemailer";
import { env } from "./config/env.js";

/** Sends one plain-text email through Gmail. Throws if it was not accepted. */
export async function sendMail(to: string, subject: string, text: string): Promise<void> {
  const { MAIL_USER, MAIL_APP_PASSWORD } = env;
  if (!MAIL_USER || !MAIL_APP_PASSWORD) {
    throw new Error("Email is not set up: MAIL_USER or MAIL_APP_PASSWORD is missing");
  }
  await nodemailer
    .createTransport({
      service: "gmail",
      auth: { user: MAIL_USER, pass: MAIL_APP_PASSWORD },
    })
    // The nurse is waiting, so give up well before the app does.
    .sendMail({
      from: { name: "Aaram", address: MAIL_USER },
      to: { name: "", address: to },
      subject,
      text,
      signal: AbortSignal.timeout(10_000),
    });
}
