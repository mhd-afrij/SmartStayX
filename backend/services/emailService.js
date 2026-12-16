// emailService.js — Nodemailer SMTP delivery & responsive HTML templates.
import nodemailer from 'nodemailer';
import QRCode from 'qrcode';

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

const renderReservationPassCard = (pass) => {
  if (!pass) return '';
  const isPaid = String(pass.paymentBadge || pass.paymentStatus || '').toUpperCase() === 'PAID';
  const statusColor = isPaid ? '#34D399' : '#FBBF24';
  const statusBg = isPaid ? '#0D3326' : '#3B2A0C';
  const statusBorder = isPaid ? '#10B981' : '#D97706';

  return `
    <table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;margin:0 0 20px;background:#161815;border:1px solid #4A3E24;border-radius:16px;border-collapse:separate;">
      <tr>
        <td style="padding:22px 24px;vertical-align:top;">
          <table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;">
            <tr>
              <td style="padding-bottom:14px;border-bottom:1px solid #2A2D26;">
                <span style="font-family:Georgia,serif;font-size:20px;font-weight:bold;color:#FFFFFF;vertical-align:middle;">${escapeHtml(pass.hotelName || 'SmartStayX Resort')}</span>
                &nbsp;
                <span style="display:inline-block;padding:3px 10px;border-radius:999px;background:${statusBg};border:1px solid ${statusBorder};color:${statusColor};font-size:11px;font-weight:bold;letter-spacing:0.06em;vertical-align:middle;">${escapeHtml(pass.paymentBadge || 'PAID')}</span>
                &nbsp;
                <span style="display:inline-block;padding:3px 10px;border-radius:999px;background:#1B261E;border:1px solid #2F4F38;color:#86EFAC;font-size:11px;font-weight:bold;vertical-align:middle;">&#8226; ${escapeHtml(pass.statusBadge || 'Confirmed')}</span>
                <div style="margin-top:4px;font-size:13px;color:#A7ACA3;">${escapeHtml(pass.roomType || 'Deluxe Room')}</div>
              </td>
            </tr>
            <tr>
              <td style="padding-top:16px;">
                <table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;">
                  <tr>
                    <td style="width:50%;padding:0 12px 14px 0;vertical-align:top;">
                      <div style="font-size:11px;color:#8D9289;margin-bottom:3px;">Primary Guest</div>
                      <div style="font-size:13px;font-weight:bold;color:#FFFFFF;">${escapeHtml(pass.primaryGuest || 'Guest')}</div>
                    </td>
                    <td style="width:50%;padding:0 0 14px 0;vertical-align:top;">
                      <div style="font-size:11px;color:#8D9289;margin-bottom:3px;">Guests &amp; Nights</div>
                      <div style="font-size:13px;font-weight:bold;color:#FFFFFF;">${escapeHtml(pass.guestsAndNights || '')}</div>
                    </td>
                  </tr>
                  <tr>
                    <td style="width:50%;padding:0 12px 14px 0;vertical-align:top;">
                      <div style="font-size:11px;color:#8D9289;margin-bottom:3px;">Check-in</div>
                      <div style="font-size:13px;font-weight:bold;color:#FFFFFF;">${escapeHtml(pass.checkIn || '')}</div>
                    </td>
                    <td style="width:50%;padding:0 0 14px 0;vertical-align:top;">
                      <div style="font-size:11px;color:#8D9289;margin-bottom:3px;">Check-out</div>
                      <div style="font-size:13px;font-weight:bold;color:#FFFFFF;">${escapeHtml(pass.checkOut || '')}</div>
                    </td>
                  </tr>
                  <tr>
                    <td style="width:50%;padding:0 12px 0 0;vertical-align:top;">
                      <div style="font-size:11px;color:#8D9289;margin-bottom:3px;">Payment</div>
                      <div style="font-size:13px;font-weight:bold;color:${statusColor};">${escapeHtml(pass.paymentStatus || 'PAID')}</div>
                    </td>
                    <td style="width:50%;padding:0;vertical-align:top;">
                      <div style="font-size:11px;color:#8D9289;margin-bottom:3px;">Total</div>
                      <div style="font-size:18px;font-weight:bold;color:#D4AF6A;">${escapeHtml(pass.totalAmount || '')}</div>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>
        </td>
        ${pass.qrCid ? `
        <td style="width:190px;padding:18px 20px 18px 0;vertical-align:middle;text-align:center;">
          <div style="background:#1B1D19;border:1px solid #2C3028;border-radius:14px;padding:14px;">
            <div style="background:#FFFFFF;border-radius:10px;padding:8px;display:inline-block;">
              <img src="cid:${escapeHtml(pass.qrCid)}" alt="Reservation QR Code" width="128" height="128" style="display:block;border:0;" />
            </div>
            <div style="margin-top:10px;font-size:10px;letter-spacing:0.1em;color:#8D9289;text-transform:uppercase;">Reference Code</div>
            <div style="margin-top:3px;font-family:Consolas,monospace;font-size:11px;font-weight:bold;color:#D4AF6A;word-break:break-all;">${escapeHtml(pass.referenceCode || '')}</div>
            <div style="margin-top:6px;font-size:11px;color:#A7ACA3;">Show QR at Front Desk</div>
          </div>
        </td>` : ''}
      </tr>
    </table>`;
};

export const renderEmailTemplate = ({ title, greeting = 'Hello,', body, details = [], reservationPass = null, ctaText, ctaUrl }) => {
  const safeUrl = sanitizeUrl(ctaUrl);
  const passHtml = renderReservationPassCard(reservationPass);
  const detailsHtml = !reservationPass && Array.isArray(details) && details.length > 0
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
  <div style="max-width:680px;margin:0 auto;background:#121410;border:1px solid #2A2D26;border-radius:16px;padding:24px;">
    <div style="color:${reservationPass ? '#D4AF6A' : '#00D6A0'};font-weight:bold;font-size:16px;letter-spacing:0.08em;text-transform:uppercase;margin-bottom:10px;">SmartStayX</div>
    <h2 style="margin:0 0 10px;color:#FFFFFF;font-family:Georgia,serif;">${escapeHtml(title)}</h2>
    <p style="margin:0 0 8px;color:#CBD5E1;">${escapeHtml(greeting)}</p>
    <p style="margin:0 0 20px;line-height:1.5;color:#A7ACA3;">${escapeHtml(body)}</p>
    ${passHtml}
    ${detailsHtml}
    ${safeUrl ? `<a href="${escapeHtml(safeUrl)}" style="display:inline-block;background:#D4AF6A;color:#121410;padding:11px 20px;border-radius:10px;text-decoration:none;font-weight:bold;">${escapeHtml(ctaText || 'View Details')}</a>` : ''}
  </div>
</body>
</html>`;
};

export const sendEmail = async ({ to, subject, title, greeting, body, details, reservationPass, ctaText, ctaUrl }) => {
  const tx = getTransporter();
  if (!tx) {
    return { sent: false, skipped: true, reason: 'SMTP not configured' };
  }
  const attachments = [];
  let passWithCid = reservationPass;
  if (reservationPass?.qrPayload) {
    const qrBuffer = await QRCode.toBuffer(String(reservationPass.qrPayload), {
      width: 240,
      margin: 1,
      color: { dark: '#111111', light: '#FFFFFF' },
    });
    const qrCid = 'reservation-qr';
    attachments.push({
      filename: 'reservation-qr.png',
      content: qrBuffer,
      cid: qrCid,
    });
    passWithCid = { ...reservationPass, qrCid };
  }

  const html = renderEmailTemplate({
    title: title || subject,
    greeting,
    body,
    details,
    reservationPass: passWithCid,
    ctaText,
    ctaUrl,
  });
  const info = await tx.sendMail({
    from: process.env.SMTP_FROM || process.env.SMTP_USER,
    to,
    subject,
    html,
    ...(attachments.length > 0 ? { attachments } : {}),
  });
  return { sent: true, messageId: info.messageId };
};
