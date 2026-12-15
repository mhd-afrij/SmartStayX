// emailService.js — Nodemailer SMTP delivery & responsive HTML templates.
import nodemailer from 'nodemailer';

let transporter = null;

export const getTransporter = () => {
  if (transporter) return transporter;
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT || 587);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  if (!host || !user || !pass) return null;

  transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });
  return transporter;
};

export const renderEmailTemplate = ({ title, greeting = 'Hello,', body, ctaText, ctaUrl }) => `
<!DOCTYPE html>
<html>
<body style="margin:0;padding:24px;background:#080C12;color:#E2E8F0;font-family:Arial,sans-serif;">
  <div style="max-width:600px;margin:0 auto;background:#111827;border:1px solid #1F2937;border-radius:12px;padding:24px;">
    <div style="color:#00D6A0;font-weight:bold;font-size:18px;margin-bottom:12px;">SmartStayX</div>
    <h2 style="margin:0 0 12px;color:#FFFFFF;">${title}</h2>
    <p style="margin:0 0 12px;">${greeting}</p>
    <p style="margin:0 0 20px;line-height:1.5;">${body}</p>
    ${ctaUrl ? `<a href="${ctaUrl}" style="display:inline-block;background:#00D6A0;color:#080C12;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:bold;">${ctaText || 'View Details'}</a>` : ''}
  </div>
</body>
</html>`;

export const sendEmail = async ({ to, subject, title, body, ctaText, ctaUrl }) => {
  const tx = getTransporter();
  if (!tx) {
    return { sent: false, skipped: true, reason: 'SMTP not configured' };
  }
  const html = renderEmailTemplate({ title: title || subject, body, ctaText, ctaUrl });
  const info = await tx.sendMail({
    from: process.env.SMTP_FROM || process.env.SMTP_USER,
    to,
    subject,
    html,
  });
  return { sent: true, messageId: info.messageId };
};
