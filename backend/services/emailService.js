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

const escapeHtml = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const sanitizeUrl = (url) => {
  const raw = String(url ?? '').trim();
  if (!raw) return '';
  if (raw.startsWith('http://') || raw.startsWith('https://')) return raw;
  return '';
};

export const renderEmailTemplate = ({ title, greeting = 'Hello,', body, details = [], ctaText, ctaUrl }) => {
  const safeUrl = sanitizeUrl(ctaUrl);
  const detailsHtml = Array.isArray(details) && details.length > 0
    ? `<table role="presentation" style="width:100%;border-collapse:collapse;margin:0 0 20px;background:#0B111B;border:1px solid #1F2937;border-radius:8px;">
        ${details
          .filter((item) => item && item.label && item.value !== undefined && item.value !== null && item.value !== '')
          .map(
            (item) =>
              `<tr><td style="padding:8px 12px;color:#94A3B8;font-size:13px;border-bottom:1px solid #1F2937;">${escapeHtml(item.label)}</td><td style="padding:8px 12px;color:#F8FAFC;font-size:13px;font-weight:bold;text-align:right;border-bottom:1px solid #1F2937;">${escapeHtml(item.value)}</td></tr>`
          )
          .join('')}
      </table>`
    : '';

  return `
<!DOCTYPE html>
<html>
<body style="margin:0;padding:24px;background:#080C12;color:#E2E8F0;font-family:Arial,sans-serif;">
  <div style="max-width:600px;margin:0 auto;background:#111827;border:1px solid #1F2937;border-radius:12px;padding:24px;">
    <div style="color:#00D6A0;font-weight:bold;font-size:18px;margin-bottom:12px;">SmartStayX</div>
    <h2 style="margin:0 0 12px;color:#FFFFFF;">${escapeHtml(title)}</h2>
    <p style="margin:0 0 12px;">${escapeHtml(greeting)}</p>
    <p style="margin:0 0 20px;line-height:1.5;">${escapeHtml(body)}</p>
    ${detailsHtml}
    ${safeUrl ? `<a href="${escapeHtml(safeUrl)}" style="display:inline-block;background:#00D6A0;color:#080C12;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:bold;">${escapeHtml(ctaText || 'View Details')}</a>` : ''}
  </div>
</body>
</html>`;
};

export const sendEmail = async ({ to, subject, title, greeting, body, details, ctaText, ctaUrl }) => {
  const tx = getTransporter();
  if (!tx) {
    return { sent: false, skipped: true, reason: 'SMTP not configured' };
  }
  const html = renderEmailTemplate({ title: title || subject, greeting, body, details, ctaText, ctaUrl });
  const info = await tx.sendMail({
    from: process.env.SMTP_FROM || process.env.SMTP_USER,
    to,
    subject,
    html,
  });
  return { sent: true, messageId: info.messageId };
};
