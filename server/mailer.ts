import nodemailer from "nodemailer";

import { getContactInbox, getSmtpConfig, isContactConfigured, isSmtpConfigured } from "./config";

function createTransporter() {
  const smtp = getSmtpConfig();
  return nodemailer.createTransport({
    host: smtp.host,
    port: smtp.port,
    secure: smtp.port === 465,
    auth:
      smtp.user && smtp.password ? { user: smtp.user, pass: smtp.password } : undefined,
  });
}

function senderAddress(): string {
  const smtp = getSmtpConfig();
  return smtp.from || smtp.user || "no-reply@pathfinder.local";
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Sends the password reset email.
 *
 * Returns false when SMTP is not configured - the caller decides what to do
 * (the reset link is never logged, so a token cannot leak into log output).
 */
export async function sendPasswordResetEmail(to: string, resetUrl: string): Promise<boolean> {
  if (!isSmtpConfigured()) return false;

  const transporter = createTransporter();
  const from = senderAddress();

  await transporter.sendMail({
    from,
    to,
    subject: "Reset your PathFinder password",
    text: [
      "A password reset was requested for your PathFinder account.",
      "",
      "Open this link to choose a new password:",
      resetUrl,
      "",
      "If you did not request this, you can ignore this email.",
    ].join("\n"),
    html: [
      "<p>A password reset was requested for your PathFinder account.</p>",
      `<p><a href="${resetUrl}">Choose a new password</a></p>`,
      "<p>If you did not request this, you can ignore this email.</p>",
    ].join(""),
  });

  return true;
}

export interface ContactMessage {
  name: string;
  email: string;
  company?: string;
  role?: string;
  message: string;
}

/**
 * Delivers a Hire Me / contact form submission to the configured inbox.
 *
 * Returns false when SMTP or the inbox is not configured; the route decides
 * how to respond. The submitter's address is set as reply-to so hitting
 * "Reply" in the inbox goes straight back to them.
 */
export async function sendContactEmail(contact: ContactMessage): Promise<boolean> {
  if (!isContactConfigured()) return false;

  const to = getContactInbox();
  if (!to) return false;

  const transporter = createTransporter();
  const from = senderAddress();

  const subject = contact.company
    ? `Hire enquiry from ${contact.name} (${contact.company})`
    : `Hire enquiry from ${contact.name}`;

  const lines = [
    `Name: ${contact.name}`,
    `Email: ${contact.email}`,
    contact.company ? `Company: ${contact.company}` : null,
    contact.role ? `Looking for: ${contact.role}` : null,
    "",
    contact.message,
  ].filter((line): line is string => line !== null);

  const htmlRows = [
    `<p><strong>Name:</strong> ${escapeHtml(contact.name)}</p>`,
    `<p><strong>Email:</strong> ${escapeHtml(contact.email)}</p>`,
    contact.company ? `<p><strong>Company:</strong> ${escapeHtml(contact.company)}</p>` : "",
    contact.role ? `<p><strong>Looking for:</strong> ${escapeHtml(contact.role)}</p>` : "",
    `<hr />`,
    `<p>${escapeHtml(contact.message).replace(/\n/g, "<br />")}</p>`,
  ].join("");

  await transporter.sendMail({
    from,
    to,
    replyTo: contact.email,
    subject,
    text: lines.join("\n"),
    html: htmlRows,
  });

  return true;
}
