const nodemailer = require('nodemailer');
require('dotenv').config();

const emailFrom = process.env.EMAIL_FROM || process.env.GMAIL_USER || 'Quickservices114@gmail.com';
const emailFromName = process.env.EMAIL_FROM_NAME || process.env.EMAIL_SENDER_NAME || 'QuickServices';

// Gmail Transporter (using nodemailer built-in 'gmail' service which handles SSL/TLS ports reliably)
const gmailUser = process.env.GMAIL_USER || process.env.SMTP_USER;
const gmailPass = (process.env.GMAIL_APP_PASSWORD || process.env.SMTP_PASS || '').replace(/\s/g, '');
const gmailTransporter = (gmailUser && gmailPass)
  ? nodemailer.createTransport({
      service: 'gmail',
      auth: { user: gmailUser, pass: gmailPass },
      tls: { rejectUnauthorized: false },
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000,
    })
  : null;

// Brevo SMTP Transporter
const brevoHost = process.env.BREVO_SMTP_HOST || 'smtp-relay.brevo.com';
const brevoPort = Number(process.env.BREVO_SMTP_PORT || 587);
const brevoUser = process.env.BREVO_SMTP_USER;
const brevoPass = process.env.BREVO_SMTP_PASS || process.env.BREVO_SMTP_KEY;
const brevoTransporter = (brevoUser && brevoPass)
  ? nodemailer.createTransport({
      host: brevoHost,
      port: brevoPort,
      secure: brevoPort === 465,
      auth: {
        user: brevoUser,
        pass: brevoPass,
      },
      tls: { rejectUnauthorized: false },
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000,
    })
  : null;

const escapeHtml = (value = '') =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const sanitizeTel = (value = '') => String(value ?? '').replace(/[^\d+]/g, '');

console.log(`📧 Email transports: Gmail=${!!gmailTransporter}, Brevo-API=${!!process.env.BREVO_API_KEY}, Brevo-SMTP=${!!brevoTransporter}`);

const sendEmail = async (to, subject, html, text, options = {}) => {
  if (!to) {
    throw new Error('Missing recipient email address');
  }

  const cleanSubject = String(subject || '').replace(/[\r\n]+/g, ' ').trim();
  const senderAddress = `"${emailFromName}" <${emailFrom}>`;
  const plainText = text || String(html || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

  const mail = {
    from: senderAddress,
    to,
    subject: cleanSubject,
    text: plainText,
    html,
  };
  if (options && options.replyTo) {
    mail.replyTo = String(options.replyTo).replace(/[\r\n]+/g, '').trim();
  }

  // Attempt 1: Gmail SMTP (Direct with service: 'gmail')
  if (gmailTransporter) {
    try {
      await gmailTransporter.sendMail(mail);
      console.log(`✅ Email sent via Gmail to ${to}`);
      return true;
    } catch (gmailErr) {
      console.warn('⚠️ Gmail SMTP failed, trying Brevo fallback:', gmailErr?.message || gmailErr);
    }
  }

  // Attempt 2: Brevo HTTP API
  if (process.env.BREVO_API_KEY) {
    try {
      const resp = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
          'api-key': process.env.BREVO_API_KEY,
        },
        body: JSON.stringify({
          sender: { email: emailFrom, name: emailFromName },
          to: [{ email: to }],
          subject: cleanSubject,
          textContent: plainText,
          htmlContent: html,
          ...(mail.replyTo ? { replyTo: { email: mail.replyTo } } : {}),
        }),
      });

      if (resp.ok) {
        console.log(`✅ Email sent via Brevo API to ${to}`);
        return true;
      }
      const errBody = await resp.text();
      console.warn(`⚠️ Brevo API failed [${resp.status}]:`, errBody.slice(0, 300));
    } catch (brevoApiErr) {
      console.warn('⚠️ Brevo API call failed:', brevoApiErr?.message || brevoApiErr);
    }
  }

  // Attempt 3: Brevo SMTP
  if (brevoTransporter) {
    try {
      await brevoTransporter.sendMail(mail);
      console.log(`✅ Email sent via Brevo SMTP to ${to}`);
      return true;
    } catch (brevoSmtpErr) {
      console.warn('⚠️ Brevo SMTP failed:', brevoSmtpErr?.message || brevoSmtpErr);
    }
  }

  if (!process.env.BREVO_API_KEY && !brevoTransporter && !gmailTransporter) {
    throw new Error('No email transport configured. Set BREVO_API_KEY or GMAIL credentials.');
  }
  throw new Error('All email transports failed. Check Render env vars and Brevo/Gmail credentials.');
};

// Helper: Generates beautiful Inbox-optimized OTP email
const generateOtpTemplate = (otp, title = 'Security Verification') => {
  const safeTitle = escapeHtml(title);
  const safeOtp = escapeHtml(otp);
  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>${safeTitle}</title>
    </head>
    <body style="margin: 0; padding: 0; background-color: #f4f6f8; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
      <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color: #f4f6f8; padding: 30px 15px;">
        <tr>
          <td align="center">
            <table border="0" cellpadding="0" cellspacing="0" width="100%" style="max-width: 520px; background-color: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.06); border: 1px solid #e2e8f0;">
              <tr>
                <td style="background: linear-gradient(135deg, #0f62c9, #ff8a3d); padding: 24px 30px; text-align: center;">
                  <h1 style="margin: 0; color: #ffffff; font-size: 24px; font-weight: 700; letter-spacing: -0.5px;">QuickServices</h1>
                  <p style="margin: 4px 0 0 0; color: rgba(255,255,255,0.9); font-size: 13px;">Home support, faster & reliable</p>
                </td>
              </tr>
              <tr>
                <td style="padding: 32px 30px;">
                  <h2 style="margin: 0 0 12px 0; color: #1e293b; font-size: 20px; font-weight: 600;">${safeTitle}</h2>
                  <p style="margin: 0 0 24px 0; color: #475569; font-size: 15px; line-height: 1.6;">
                    Please use the following single-use verification code to complete your request.
                  </p>
                  <div style="background-color: #f8fafc; border: 2px dashed #cbd5e1; border-radius: 12px; padding: 20px; text-align: center; margin-bottom: 24px;">
                    <span style="font-size: 34px; font-weight: 700; letter-spacing: 8px; color: #0f62c9; font-family: monospace;">${safeOtp}</span>
                    <p style="margin: 8px 0 0 0; color: #64748b; font-size: 13px;">Valid for the next 10 minutes</p>
                  </div>
                  <p style="margin: 0 0 12px 0; color: #475569; font-size: 14px; line-height: 1.5;">
                    If you did not request this verification code, no action is needed. Your account remains secure.
                  </p>
                </td>
              </tr>
              <tr>
                <td style="background-color: #f8fafc; padding: 18px 30px; text-align: center; border-top: 1px solid #e2e8f0;">
                  <p style="margin: 0; color: #94a3b8; font-size: 12px;">© ${new Date().getFullYear()} QuickServices Platform. All rights reserved.</p>
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    </body>
    </html>
  `;
  const text = `QuickServices Verification Code: ${otp}\n\nYour single-use code is: ${otp}\nValid for 10 minutes.\n\nIf you did not request this code, please ignore this email.`;
  return { html, text };
};

// Helper: Generates Booking Confirmation / Alert Email
const generateBookingTemplate = (booking, isForAdmin = false, options = {}) => {
  const serviceName = (booking.serviceType || 'Service').toUpperCase();
  const title = options.forProvider
    ? `New Job Request: ${serviceName}`
    : (isForAdmin ? `New Booking Alert: ${serviceName}` : `Booking Confirmed: ${serviceName}`);
  const footerNote = options.forProvider
    ? 'Please open your QuickServices Provider Dashboard to accept or decline this request.'
    : 'Track live status anytime in your QuickServices account dashboard.';

  const safeTitle = escapeHtml(title);
  const safeServiceName = escapeHtml(serviceName);
  const safeBookingId = escapeHtml((booking._id || '').toString().slice(-6));
  const safeCustomerName = escapeHtml(booking.customerName || 'N/A');
  const safeCustomerPhone = escapeHtml(booking.customerPhone || 'N/A');
  const safeCustomerTel = sanitizeTel(booking.customerPhone || '');
  const safeAddress = escapeHtml(
    [booking.address?.fullAddress || '', booking.address?.city || '', booking.address?.pincode || '']
      .filter(Boolean)
      .join(', ')
  );
  const scheduleLabel = booking.preferredDate
    ? new Date(booking.preferredDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
    : 'Immediate';
  const safeSchedule = escapeHtml(`${scheduleLabel} (${booking.preferredTime || 'Standard hours'})`);
  const safeAmount = escapeHtml(booking.amount || booking.originalAmount || 0);
  const safeProviderName = escapeHtml(booking.provider?.name || '');
  const safeProviderPhone = escapeHtml(booking.provider?.phone || '');
  const safeProviderTel = sanitizeTel(booking.provider?.phone || '');

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <title>${safeTitle}</title>
    </head>
    <body style="margin: 0; padding: 0; background-color: #f4f6f8; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
      <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color: #f4f6f8; padding: 30px 15px;">
        <tr>
          <td align="center">
            <table border="0" cellpadding="0" cellspacing="0" width="100%" style="max-width: 560px; background-color: #ffffff; border-radius: 16px; overflow: hidden; border: 1px solid #e2e8f0;">
              <tr>
                <td style="background: linear-gradient(135deg, #0f62c9, #10b981); padding: 24px 30px; color: #ffffff;">
                  <h1 style="margin: 0; font-size: 22px;">${safeTitle}</h1>
                  <p style="margin: 4px 0 0 0; opacity: 0.9; font-size: 13px;">Booking ID: #${safeBookingId}</p>
                </td>
              </tr>
              <tr>
                <td style="padding: 24px 30px;">
                  <table border="0" cellpadding="8" cellspacing="0" width="100%" style="font-size: 14px; color: #334155;">
                    <tr style="border-bottom: 1px solid #f1f5f9;">
                      <td style="color: #64748b; width: 40%;">Service Requested:</td>
                      <td style="font-weight: 600; color: #0f62c9;">${safeServiceName}</td>
                    </tr>
                    <tr style="border-bottom: 1px solid #f1f5f9;">
                      <td style="color: #64748b;">Customer Name:</td>
                      <td style="font-weight: 600;">${safeCustomerName}</td>
                    </tr>
                    <tr style="border-bottom: 1px solid #f1f5f9;">
                      <td style="color: #64748b;">Customer Phone:</td>
                      <td style="font-weight: 600;">${safeCustomerTel ? `<a href="tel:${safeCustomerTel}" style="color: #0f62c9; text-decoration: none;">${safeCustomerPhone}</a>` : safeCustomerPhone}</td>
                    </tr>
                    <tr style="border-bottom: 1px solid #f1f5f9;">
                      <td style="color: #64748b;">Service Address:</td>
                      <td>${safeAddress || 'On file'}</td>
                    </tr>
                    <tr style="border-bottom: 1px solid #f1f5f9;">
                      <td style="color: #64748b;">Preferred Schedule:</td>
                      <td>${safeSchedule}</td>
                    </tr>
                    <tr style="border-bottom: 1px solid #f1f5f9;">
                      <td style="color: #64748b;">Amount:</td>
                      <td style="font-weight: 700; color: #10b981;">₹${safeAmount}</td>
                    </tr>
                    ${booking.provider ? `
                    <tr style="background-color: #f0fdf4;">
                      <td style="color: #166534; font-weight: 600;">Assigned Specialist:</td>
                      <td style="color: #166534; font-weight: 700;">${safeProviderName}${safeProviderPhone ? ` (${safeProviderTel ? `<a href="tel:${safeProviderTel}" style="color: #166534;">${safeProviderPhone}</a>` : safeProviderPhone})` : ''}</td>
                    </tr>
                    ` : ''}
                  </table>
                  <p style="margin: 20px 0 0 0; color: #64748b; font-size: 13px;">
                    ${escapeHtml(footerNote)}
                  </p>
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    </body>
    </html>
  `;

  const text = `${title}\n\nBooking ID: #${(booking._id || '').toString().slice(-6)}\nService: ${serviceName}\nCustomer: ${booking.customerName || 'N/A'}\nPhone: ${booking.customerPhone || 'N/A'}\nAddress: ${booking.address?.fullAddress || ''}\nAmount: ₹${booking.amount || booking.originalAmount || 0}\nStatus: ${booking.status || 'pending'}\n\n${footerNote}`;
  return { html, text };
};

// Helper: Generates a concise transactional status/update email
const generateNotificationTemplate = (heading, bodyLines = [], accent = '#0f62c9') => {
  const safeHeading = escapeHtml(heading);
  const safeAccent = /^#[0-9a-fA-F]{6}$/.test(accent) ? accent : '#0f62c9';
  const renderedLines = bodyLines
    .filter(Boolean)
    .map((line) => `<p style="margin: 0 0 12px 0; color: #334155; font-size: 15px; line-height: 1.6;">${escapeHtml(line)}</p>`)
    .join('');

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>${safeHeading}</title>
    </head>
    <body style="margin: 0; padding: 0; background-color: #f4f6f8; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
      <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color: #f4f6f8; padding: 30px 15px;">
        <tr>
          <td align="center">
            <table border="0" cellpadding="0" cellspacing="0" width="100%" style="max-width: 560px; background-color: #ffffff; border-radius: 16px; overflow: hidden; border: 1px solid #e2e8f0; box-shadow: 0 4px 12px rgba(0,0,0,0.06);">
              <tr>
                <td style="background: ${safeAccent}; padding: 22px 28px; color: #ffffff;">
                  <h1 style="margin: 0; font-size: 20px; font-weight: 700;">${safeHeading}</h1>
                  <p style="margin: 4px 0 0 0; opacity: 0.9; font-size: 13px;">QuickServices Notification</p>
                </td>
              </tr>
              <tr>
                <td style="padding: 26px 28px;">
                  ${renderedLines}
                  <p style="margin: 18px 0 0 0; color: #64748b; font-size: 13px;">
                    Open your QuickServices dashboard for full details and live updates.
                  </p>
                </td>
              </tr>
              <tr>
                <td style="background-color: #f8fafc; padding: 16px 28px; text-align: center; border-top: 1px solid #e2e8f0;">
                  <p style="margin: 0; color: #94a3b8; font-size: 12px;">© ${new Date().getFullYear()} QuickServices Platform. All rights reserved.</p>
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    </body>
    </html>
  `;
  const text = `${heading}\n\n${bodyLines.filter(Boolean).join('\n\n')}\n\nOpen your QuickServices dashboard for full details.`;
  return { html, text };
};

// Helper: Generates an Admin reply email for a contact-form message
const generateContactReplyTemplate = (contact, replyMessage) => {
  const escape = (s = '') => String(s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  const name = escape(contact.name || 'there');
  const topic = escape(contact.topic || 'General support');
  const original = escape(contact.message || '');
  const reply = escape(replyMessage || '').replace(/\n/g, '<br>');

  const html = `
    <!DOCTYPE html>
    <html>
    <head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>QuickServices Reply</title></head>
    <body style="margin:0;padding:0;background-color:#f4f6f8;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
      <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color:#f4f6f8;padding:30px 15px;">
        <tr><td align="center">
          <table border="0" cellpadding="0" cellspacing="0" width="100%" style="max-width:560px;background-color:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;box-shadow:0 4px 12px rgba(0,0,0,0.06);">
            <tr><td style="background:linear-gradient(135deg,#0f62c9,#ff8a3d);padding:24px 30px;">
              <h1 style="margin:0;color:#ffffff;font-size:22px;font-weight:700;">QuickServices Support</h1>
              <p style="margin:4px 0 0 0;color:rgba(255,255,255,0.9);font-size:13px;">We've replied to your message</p>
            </td></tr>
            <tr><td style="padding:30px;">
              <p style="margin:0 0 18px 0;color:#1e293b;font-size:16px;font-weight:600;">Hi ${name},</p>
              <p style="margin:0 0 20px 0;color:#475569;font-size:15px;line-height:1.6;">Thanks for reaching out about <strong>${topic}</strong>. Here is our response:</p>
              <div style="background-color:#f0f7ff;border-left:4px solid #0f62c9;border-radius:8px;padding:16px 18px;margin-bottom:22px;color:#0f172a;font-size:15px;line-height:1.6;">${reply}</div>
              ${original ? `
              <p style="margin:0 0 8px 0;color:#94a3b8;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.5px;">Your original message</p>
              <div style="background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:14px 16px;color:#475569;font-size:14px;line-height:1.5;">${original}</div>` : ''}
              <p style="margin:22px 0 0 0;color:#475569;font-size:14px;line-height:1.6;">Need anything else? Just reply to this email or call us at <a href="tel:+919682645127" style="color:#0f62c9;text-decoration:none;font-weight:600;">+91 96826 45127</a>.</p>
            </td></tr>
            <tr><td style="background-color:#f8fafc;padding:18px 30px;text-align:center;border-top:1px solid #e2e8f0;">
              <p style="margin:0;color:#94a3b8;font-size:12px;">© ${new Date().getFullYear()} QuickServices Platform. All rights reserved.</p>
            </td></tr>
          </table>
        </td></tr>
      </table>
    </body>
    </html>`;
  const text = `Hi ${contact.name || 'there'},\n\nThanks for contacting QuickServices about "${contact.topic || 'General support'}".\n\nOur reply:\n${replyMessage || ''}\n\nYour original message:\n${contact.message || ''}\n\nNeed anything else? Call +91 96826 45127.`;
  return { html, text };
};

module.exports = sendEmail;
module.exports.sendEmail = sendEmail;
module.exports.generateOtpTemplate = generateOtpTemplate;
module.exports.generateBookingTemplate = generateBookingTemplate;
module.exports.generateNotificationTemplate = generateNotificationTemplate;
module.exports.generateContactReplyTemplate = generateContactReplyTemplate;
