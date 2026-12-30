const { sendEmail, escapeHtml } = require('./emailService');

const roundCurrency = (value) => {
    const num = Number(value);
    if (!Number.isFinite(num) || num <= 0) return 0;
    return Math.round(num * 100) / 100;
};

const safeEscapeHtml = (value = '') => {
    if (typeof escapeHtml === 'function') return escapeHtml(value);
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
};

const getAdminInboxEmail = () =>
    (
        process.env.ADMIN_EMAIL ||
        process.env.GMAIL_USER ||
        process.env.EMAIL_FROM ||
        'Quickservices114@gmail.com'
    ).trim();

const formatRegistrationDate = (dateValue) => {
    const d = dateValue ? new Date(dateValue) : new Date();
    if (Number.isNaN(d.getTime())) return new Date().toLocaleString('en-IN');
    return d.toLocaleString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
        timeZone: 'Asia/Kolkata',
    });
};

/**
 * Single source of truth for provider bookings, revenue, paid, and pending amounts.
 * Strictly excludes cancelled bookings from all revenue/earnings totals.
 */
const computeProviderRevenue = (provider = {}, bookings = []) => {
    const list = Array.isArray(bookings) ? bookings : [];

    let activeBookings = 0;
    let completedBookings = 0;
    let cancelledBookings = 0;
    let totalEarnings = 0;
    let completedEarnings = 0;
    let dailyEarnings = 0;
    let weeklyEarnings = 0;
    let monthlyEarnings = 0;

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const startOfWeek = startOfToday - 6 * 24 * 60 * 60 * 1000;
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();

    for (const b of list) {
        const status = String(b?.status || '').toLowerCase();
        const amount = roundCurrency(b?.amount);

        if (status === 'cancelled' || status === 'rejected') {
            if (status === 'cancelled') cancelledBookings += 1;
            continue; // Cancelled / rejected bookings never count as revenue
        }

        const refDateRaw = b?.completedAt || b?.preferredDate || b?.createdAt;
        const refTs = refDateRaw ? new Date(refDateRaw).getTime() : 0;

        if (status === 'completed') {
            completedBookings += 1;
            completedEarnings += amount;
            if (refTs >= startOfToday) dailyEarnings += amount;
            if (refTs >= startOfWeek) weeklyEarnings += amount;
            if (refTs >= startOfMonth) monthlyEarnings += amount;
        } else {
            activeBookings += 1;
        }

        totalEarnings += amount;
    }

    totalEarnings = roundCurrency(totalEarnings);
    completedEarnings = roundCurrency(completedEarnings);
    dailyEarnings = roundCurrency(dailyEarnings);
    weeklyEarnings = roundCurrency(weeklyEarnings);
    monthlyEarnings = roundCurrency(monthlyEarnings);

    const rawPayouts = Array.isArray(provider?.payouts) ? provider.payouts : [];
    const normalizedPayouts = rawPayouts
        .map((p) => {
            const plain = p && typeof p.toObject === 'function' ? p.toObject() : p;
            return {
                _id: plain?._id,
                amount: roundCurrency(plain?.amount),
                paymentDate: plain?.paymentDate || plain?.recordedAt || null,
                status: plain?.status === 'pending' ? 'pending' : 'paid',
                method: plain?.method || 'upi',
                notes: plain?.notes || '',
                recordedAt: plain?.recordedAt || plain?.paymentDate || null,
            };
        })
        .sort((a, b) => {
            const da = a.paymentDate ? new Date(a.paymentDate).getTime() : 0;
            const db = b.paymentDate ? new Date(b.paymentDate).getTime() : 0;
            return db - da;
        });

    let paidAmount = 0;
    let lastPaymentDate = null;

    if (normalizedPayouts.length > 0) {
        for (const p of normalizedPayouts) {
            if (p.status === 'paid') {
                paidAmount += p.amount;
                if (p.paymentDate) {
                    const pTime = new Date(p.paymentDate).getTime();
                    const lastTime = lastPaymentDate ? new Date(lastPaymentDate).getTime() : 0;
                    if (!Number.isNaN(pTime) && pTime > lastTime) {
                        lastPaymentDate = p.paymentDate;
                    }
                }
            }
        }
    } else if (provider?.paidAmount) {
        paidAmount = roundCurrency(provider.paidAmount);
        lastPaymentDate = provider.lastPaymentDate || null;
    } else if (provider?.lastPaymentDate) {
        lastPaymentDate = provider.lastPaymentDate;
    }

    paidAmount = roundCurrency(paidAmount);
    const pendingAmount = roundCurrency(Math.max(0, totalEarnings - paidAmount));

    let paymentStatus = 'pending';
    if (totalEarnings > 0 && pendingAmount === 0) {
        paymentStatus = 'paid';
    } else if (totalEarnings === 0 && paidAmount > 0 && provider?.payoutStatus === 'paid') {
        paymentStatus = 'paid';
    }

    return {
        totalBookings: list.length,
        activeBookings,
        completedBookings,
        cancelledBookings,
        totalEarnings,
        completedEarnings,
        dailyEarnings,
        weeklyEarnings,
        monthlyEarnings,
        paidAmount,
        pendingAmount,
        paymentStatus,
        lastPaymentDate,
        payouts: normalizedPayouts,
    };
};

/**
 * Best-effort admin email alert whenever a customer or service provider creates an account.
 * Never throws so user/provider registration is never blocked by transient SMTP issues.
 */
const sendAdminRegistrationEmail = async ({
    name = 'User',
    email = 'Not provided',
    accountType = 'Customer',
    createdAt = new Date(),
    category = '',
    phone = '',
    whatsappNumber = '',
    city = '',
    serviceArea = '',
}) => {
    try {
        const adminEmail = getAdminInboxEmail();
        if (!adminEmail) return { sent: false, error: 'Missing admin inbox email' };

        const isProvider = String(accountType).toLowerCase().includes('provider');
        const label = isProvider ? 'Service Provider' : 'Customer';
        const formattedDate = formatRegistrationDate(createdAt);
        const subject = `New ${label} Registered: ${name}`;

        const rows = [
            ['Full Name', name || 'N/A'],
            ['Email Address', email || 'N/A'],
            ['Account Type', label],
            ['Registration Date', formattedDate],
        ];

        if (phone) rows.push(['Phone Number', phone]);
        if (isProvider) {
            if (whatsappNumber) rows.push(['WhatsApp Number', whatsappNumber]);
            if (category) rows.push(['Service Category', category]);
            if (city || serviceArea) {
                rows.push(['Service Area', [city, serviceArea].filter(Boolean).join(' — ')]);
            }
        }

        const rowsHtml = rows
            .map(
                ([k, v]) => `
                <tr style="border-bottom: 1px solid #f1f5f9;">
                    <td style="padding: 10px 8px; color: #64748b; font-size: 14px; width: 42%;">${safeEscapeHtml(k)}:</td>
                    <td style="padding: 10px 8px; color: #0f172a; font-size: 14px; font-weight: 600;">${safeEscapeHtml(v)}</td>
                </tr>`
            )
            .join('');

        const accent = isProvider ? '#f97316' : '#0f62c9';
        const frontendUrl = process.env.FRONTEND_URL || 'https://quick-services-beta.vercel.app';
        const actionLink = isProvider ? `${frontendUrl}/admin/providers` : `${frontendUrl}/admin/users`;
        const actionLabel = isProvider ? 'Review Provider in Admin Panel' : 'View Users in Admin Panel';

        const html = `
        <!DOCTYPE html>
        <html>
        <head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>${safeEscapeHtml(subject)}</title></head>
        <body style="margin:0;padding:0;background-color:#f4f6f8;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
          <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color:#f4f6f8;padding:30px 15px;">
            <tr><td align="center">
              <table border="0" cellpadding="0" cellspacing="0" width="100%" style="max-width:560px;background-color:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;box-shadow:0 4px 12px rgba(0,0,0,0.06);">
                <tr>
                  <td style="background:${accent};padding:22px 28px;color:#ffffff;">
                    <h1 style="margin:0;font-size:21px;font-weight:700;">New ${safeEscapeHtml(label)} Registration</h1>
                    <p style="margin:4px 0 0 0;opacity:0.92;font-size:13px;">QuickServices Admin Notification</p>
                  </td>
                </tr>
                <tr>
                  <td style="padding:26px 28px;">
                    <p style="margin:0 0 16px 0;color:#334155;font-size:14px;line-height:1.5;">
                      A new <strong>${safeEscapeHtml(label)}</strong> account was just created on QuickServices.
                    </p>
                    <table border="0" cellpadding="0" cellspacing="0" width="100%" style="border-collapse:collapse;margin-bottom:22px;">
                      ${rowsHtml}
                    </table>
                    <div style="text-align:center;margin-top:20px;">
                      <a href="${safeEscapeHtml(actionLink)}" style="background:${accent};color:#ffffff;padding:12px 24px;text-decoration:none;border-radius:9999px;font-weight:600;font-size:13px;display:inline-block;">
                        ${safeEscapeHtml(actionLabel)}
                      </a>
                    </div>
                  </td>
                </tr>
                <tr>
                  <td style="background-color:#f8fafc;padding:14px 28px;text-align:center;border-top:1px solid #e2e8f0;">
                    <p style="margin:0;color:#94a3b8;font-size:12px;">© ${new Date().getFullYear()} QuickServices Platform</p>
                  </td>
                </tr>
              </table>
            </td></tr>
          </table>
        </body>
        </html>`;

        const text = [
            `New ${label} Registration on QuickServices`,
            ...rows.map(([k, v]) => `${k}: ${v}`),
            `Admin Link: ${actionLink}`,
        ].join('\n');

        await sendEmail(adminEmail, subject, html, text);
        return { sent: true, to: adminEmail };
    } catch (err) {
        console.warn('Admin registration email skipped/failed:', err?.message || err);
        return { sent: false, error: err?.message || String(err) };
    }
};

module.exports = {
    roundCurrency,
    getAdminInboxEmail,
    formatRegistrationDate,
    computeProviderRevenue,
    sendAdminRegistrationEmail,
};
