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
      connectionTimeout: 3500, // Fast 3.5s timeout on cloud so user never waits 15s
      greetingTimeout: 3000,
      socketTimeout: 5000,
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
      connectionTimeout: 4000,
      greetingTimeout: 3000,
      socketTimeout: 5000,
    })
  : null;

console.log(`📧 Email transports: Gmail=${!!gmailTransporter}, Brevo-API=${!!process.env.BREVO_API_KEY}, Brevo-SMTP=${!!brevoTransporter}`);

const sendEmail = async (to, subject, html, text) => {
  if (!to) {
    throw new Error('Missing recipient email address');
  }

  const senderAddress = `"${emailFromName}" <${emailFrom}>`;
  const plainText = text || html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

  // Clean transactional headers - aligned Message-ID domain and NO bulk/unsubscribe flags
  const senderDomain = emailFrom.includes('@') ? emailFrom.split('@')[1] : 'gmail.com';
  const mailHeaders = {
    'X-Entity-Ref-ID': `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    'Message-ID': `<${Date.now()}.${Math.random().toString(36).slice(2, 10)}@${senderDomain}>`,
  };

  const mail = {
    from: senderAddress,
    to,
    subject,
    text: plainText,
    html,
    headers: mailHeaders,
  };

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
          subject,
          textContent: plainText,
          htmlContent: html,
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
  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>${title}</title>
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
                  <h2 style="margin: 0 0 12px 0; color: #1e293b; font-size: 20px; font-weight: 600;">${title}</h2>
                  <p style="margin: 0 0 24px 0; color: #475569; font-size: 15px; line-height: 1.6;">
                    Please use the following single-use verification code to complete your request.
                  </p>
                  <div style="background-color: #f8fafc; border: 2px dashed #cbd5e1; border-radius: 12px; padding: 20px; text-align: center; margin-bottom: 24px;">
                    <span style="font-size: 34px; font-weight: 700; letter-spacing: 8px; color: #0f62c9; font-family: monospace;">${otp}</span>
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

// Helper: Generates Booking Confirmation Email
const generateBookingTemplate = (booking, isForAdmin = false) => {
  const serviceName = (booking.serviceType || 'Service').toUpperCase();
  const title = isForAdmin
    ? `🔔 New Booking Alert: ${serviceName}`
    : `🎉 Booking Confirmed: ${serviceName}`;

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <title>${title}</title>
    </head>
    <body style="margin: 0; padding: 0; background-color: #f4f6f8; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
      <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color: #f4f6f8; padding: 30px 15px;">
        <tr>
          <td align="center">
            <table border="0" cellpadding="0" cellspacing="0" width="100%" style="max-width: 560px; background-color: #ffffff; border-radius: 16px; overflow: hidden; border: 1px solid #e2e8f0;">
              <tr>
                <td style="background: linear-gradient(135deg, #0f62c9, #10b981); padding: 24px 30px; color: #ffffff;">
                  <h1 style="margin: 0; font-size: 22px;">${title}</h1>
                  <p style="margin: 4px 0 0 0; opacity: 0.9; font-size: 13px;">Booking ID: #${(booking._id || '').toString().slice(-6)}</p>
                </td>
              </tr>
              <tr>
                <td style="padding: 24px 30px;">
                  <table border="0" cellpadding="8" cellspacing="0" width="100%" style="font-size: 14px; color: #334155;">
                    <tr style="border-bottom: 1px solid #f1f5f9;">
                      <td style="color: #64748b; width: 40%;">Service Requested:</td>
                      <td style="font-weight: 600; color: #0f62c9;">${serviceName}</td>
                    </tr>
                    <tr style="border-bottom: 1px solid #f1f5f9;">
                      <td style="color: #64748b;">Customer Name:</td>
                      <td style="font-weight: 600;">${booking.customerName || 'N/A'}</td>
                    </tr>
                    <tr style="border-bottom: 1px solid #f1f5f9;">
                      <td style="color: #64748b;">Customer Phone:</td>
                      <td style="font-weight: 600;"><a href="tel:${booking.customerPhone}" style="color: #0f62c9; text-decoration: none;">${booking.customerPhone || 'N/A'}</a></td>
                    </tr>
                    <tr style="border-bottom: 1px solid #f1f5f9;">
                      <td style="color: #64748b;">Service Address:</td>
                      <td>${booking.address?.fullAddress || ''}, ${booking.address?.city || ''} ${booking.address?.pincode || ''}</td>
                    </tr>
                    <tr style="border-bottom: 1px solid #f1f5f9;">
                      <td style="color: #64748b;">Preferred Schedule:</td>
                      <td>${booking.preferredDate ? new Date(booking.preferredDate).toLocaleDateString() : 'Immediate'} (${booking.preferredTime || 'Standard hours'})</td>
                    </tr>
                    <tr style="border-bottom: 1px solid #f1f5f9;">
                      <td style="color: #64748b;">Amount:</td>
                      <td style="font-weight: 700; color: #10b981;">₹${booking.amount || booking.originalAmount || 0}</td>
                    </tr>
                    ${booking.provider ? `
                    <tr style="background-color: #f0fdf4;">
                      <td style="color: #166534; font-weight: 600;">Assigned Specialist:</td>
                      <td style="color: #166534; font-weight: 700;">${booking.provider.name} (<a href="tel:${booking.provider.phone}" style="color: #166534;">${booking.provider.phone}</a>)</td>
                    </tr>
                    ` : ''}
                  </table>
                  <p style="margin: 20px 0 0 0; color: #64748b; font-size: 13px;">
                    Track live status anytime in your QuickServices account dashboard.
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

  const text = `${title}\n\nBooking ID: #${(booking._id || '').toString().slice(-6)}\nService: ${serviceName}\nCustomer: ${booking.customerName}\nPhone: ${booking.customerPhone}\nAddress: ${booking.address?.fullAddress}\nAmount: ₹${booking.amount || 0}\n\nStatus: ${booking.status}`;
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
module.exports.generateContactReplyTemplate = generateContactReplyTemplate;
